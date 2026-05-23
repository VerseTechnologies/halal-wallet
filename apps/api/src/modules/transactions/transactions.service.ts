/**
 * TransactionsService — CRUD + halal classification + reclassify-all.
 *
 * Money:
 *   - amountMillimes is stored as a non-negative bigint magnitude.
 *   - The `type` column ('spend' | 'income') carries the direction.
 *   - currentBalanceMillimes on Account is maintained atomically using
 *     `{ increment }` / `{ decrement }` inside the same `prisma.$transaction`
 *     as the transaction insert, so concurrent inserts never persist a stale
 *     balance.
 *
 * Round-up on spend:
 *   - If the user has `profile.roundUpEnabled` and a `defaultRoundUpGoalId`,
 *     spends get rounded up to the next whole DT and the difference is added
 *     as a `goal_contribution` on the default goal — atomically inside the
 *     same `$transaction` as the transaction insert. If the round-up would
 *     overshoot the goal target, the contribution is skipped (still records
 *     the transaction; user's spend isn't blocked by a saturated goal).
 *
 * Classification:
 *   - On create the classifier is called via HalalClassifier and its result is
 *     persisted (halalStatus + halalReason + halalRuleId).
 *   - User override sets classificationOverridden = true, which then short-
 *     circuits future reclassify-all runs.
 */
import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { HalalClassifier } from '@zubbi/ai';
import type { Prisma } from '@prisma/client';
import { MILLIMES_PER_DT } from '@zubbi/types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { HALAL_CLASSIFIER } from '../ai/ai.module';
import type {
  ClassifyOverrideDto,
  CreateTransactionDto,
  TransactionFilterDto,
  UpdateTransactionDto,
} from './dto/transaction.dto';

/** Hard cap on rows processed by reclassify-all in one invocation. */
const RECLASSIFY_BATCH_CAP = 500;

@Injectable()
export class TransactionsService {
  private readonly logger = new Logger(TransactionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(HALAL_CLASSIFIER) private readonly classifier: HalalClassifier,
  ) {}

  // ─── queries ──────────────────────────────────────────────────────────────

  async list(userId: string, filter: TransactionFilterDto) {
    const where: Prisma.TransactionWhereInput = { userId };
    if (filter.from || filter.to) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (filter.from) dateFilter.gte = new Date(filter.from);
      if (filter.to) dateFilter.lte = new Date(filter.to);
      where.date = dateFilter;
    }
    if (filter.category && filter.category.length > 0) where.category = { in: filter.category };
    if (filter.halalStatus && filter.halalStatus.length > 0)
      where.halalStatus = { in: filter.halalStatus };
    if (filter.type) where.type = filter.type;
    if (filter.accountId) where.accountId = filter.accountId;
    if (filter.minMillimes !== undefined || filter.maxMillimes !== undefined) {
      const amountFilter: Prisma.BigIntFilter = {};
      if (filter.minMillimes !== undefined) amountFilter.gte = BigInt(filter.minMillimes);
      if (filter.maxMillimes !== undefined) amountFilter.lte = BigInt(filter.maxMillimes);
      where.amountMillimes = amountFilter;
    }
    if (filter.search) {
      const q = filter.search;
      where.OR = [
        { merchant: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    const limit = filter.limit ?? 50;
    const cursor = filter.cursor ? { id: filter.cursor } : undefined;

    const rows = await this.prisma.transaction.findMany({
      where,
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
    });

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? items[items.length - 1]!.id : null;
    return { items, nextCursor };
  }

  async getById(userId: string, id: string) {
    const tx = await this.prisma.transaction.findUnique({ where: { id } });
    if (!tx) throw new NotFoundException('Transaction not found');
    if (tx.userId !== userId) throw new ForbiddenException();
    return tx;
  }

  // ─── mutations ────────────────────────────────────────────────────────────

  async create(userId: string, dto: CreateTransactionDto) {
    if (dto.accountId) await this.assertAccountOwned(userId, dto.accountId);

    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: {
        locale: true,
        classificationStrictness: true,
        roundUpEnabled: true,
        defaultRoundUpGoalId: true,
      },
    });

    // If this transaction was created from a receipt, surface the OCR line
    // items to the classifier so a Heineken on a Carrefour receipt still
    // resolves to haram instead of being short-circuited by the merchant
    // allowlist.
    const lineItems = await this.loadReceiptLineItems(userId, dto.receiptId);

    const classification = await this.classifier.classify({
      merchant: dto.merchant,
      description: dto.description ?? '',
      category: dto.category ?? 'other',
      amountMillimes: dto.amountMillimes,
      locale: (profile?.locale as 'en' | 'fr' | 'ar' | undefined) ?? 'en',
      strictness:
        (profile?.classificationStrictness as
          | 'strict'
          | 'balanced'
          | 'track_only'
          | undefined) ?? 'balanced',
      ...(lineItems.length > 0 ? { lineItems } : {}),
    });

    const amount = BigInt(Math.abs(dto.amountMillimes));

    // Compute the round-up contribution (if any) up-front so it can join the
    // same `$transaction` as the insert + balance bump.
    const roundUp = await this.maybeComputeRoundUp(userId, dto.type, amount, profile);

    const txCreate = this.prisma.transaction.create({
      data: {
        userId,
        accountId: dto.accountId ?? null,
        date: new Date(dto.date),
        merchant: dto.merchant,
        description: dto.description ?? '',
        amountMillimes: amount,
        type: dto.type,
        category: dto.category ?? 'other',
        halalStatus: classification.status,
        halalReason: classification.reason,
        halalRuleId: classification.ruleId,
        classificationOverridden: false,
        source: dto.source ?? 'manual',
        receiptId: dto.receiptId ?? null,
        notes: dto.notes ?? null,
      },
    });

    const ops: Prisma.PrismaPromise<unknown>[] = [txCreate];
    if (dto.accountId) {
      // Use atomic increment/decrement instead of full re-scan; the magnitude
      // of the change is `+amount` for income, `-amount` for spend.
      ops.push(
        this.prisma.account.update({
          where: { id: dto.accountId },
          data: {
            currentBalanceMillimes:
              dto.type === 'income' ? { increment: amount } : { decrement: amount },
          },
        }),
      );
    }
    if (roundUp) {
      ops.push(
        this.prisma.goalContribution.create({
          data: {
            goalId: roundUp.goalId,
            userId,
            amountMillimes: roundUp.amount,
            source: 'round_up',
            // The transactionId can't be wired up here because the
            // GoalContribution.transactionId references Transaction(id) which
            // we don't yet know — leave null. UI can attribute via timestamp.
            transactionId: null,
          },
        }),
        this.prisma.savingsGoal.update({
          where: { id: roundUp.goalId },
          data: { currentMillimes: { increment: roundUp.amount } },
        }),
      );
    }
    const [tx] = await this.prisma.$transaction(ops);
    return tx;
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    const before = await this.getById(userId, id);
    const data: Prisma.TransactionUpdateInput = {};

    if (dto.merchant !== undefined) data.merchant = dto.merchant;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.amountMillimes !== undefined) data.amountMillimes = BigInt(Math.abs(dto.amountMillimes));
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.date !== undefined) data.date = new Date(dto.date);
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.accountId !== undefined) {
      if (dto.accountId) await this.assertAccountOwned(userId, dto.accountId);
      data.account = dto.accountId
        ? { connect: { id: dto.accountId } }
        : { disconnect: true };
    }

    // Re-classify if merchant/description/category/amount changed AND
    // the user hasn't manually overridden.
    const merchantChanged = dto.merchant !== undefined && dto.merchant !== before.merchant;
    const descChanged = dto.description !== undefined && dto.description !== before.description;
    const categoryChanged = dto.category !== undefined && dto.category !== before.category;
    const amountChanged =
      dto.amountMillimes !== undefined && BigInt(Math.abs(dto.amountMillimes)) !== before.amountMillimes;

    if (
      !before.classificationOverridden &&
      (merchantChanged || descChanged || categoryChanged || amountChanged)
    ) {
      const profile = await this.prisma.profile.findUnique({
        where: { userId },
        select: { locale: true, classificationStrictness: true },
      });
      const merchant = dto.merchant ?? before.merchant;
      const description = dto.description ?? before.description;
      const category = (dto.category ?? before.category) as
        | (typeof CATEGORIES_ENUM)[number]
        | undefined;
      const amountMillimes =
        dto.amountMillimes !== undefined ? dto.amountMillimes : Number(before.amountMillimes);

      const c = await this.classifier.classify({
        merchant,
        description,
        category,
        amountMillimes,
        locale: (profile?.locale as 'en' | 'fr' | 'ar' | undefined) ?? 'en',
        strictness:
          (profile?.classificationStrictness as
            | 'strict'
            | 'balanced'
            | 'track_only'
            | undefined) ?? 'balanced',
      });
      data.halalStatus = c.status;
      data.halalReason = c.reason;
      data.halalRuleId = c.ruleId;
    }

    const updated = await this.prisma.transaction.update({ where: { id }, data });

    // Recompute balance(s) — both old and new account if moved. The edit path
    // is rarer than create and the math depends on multiple field deltas, so
    // a full scan is simplest here.
    const accountsToRecompute = new Set<string>();
    if (before.accountId) accountsToRecompute.add(before.accountId);
    if (updated.accountId) accountsToRecompute.add(updated.accountId);
    for (const accId of accountsToRecompute) await this.recomputeBalance(accId);
    return updated;
  }

  async remove(userId: string, id: string) {
    const before = await this.getById(userId, id);
    await this.prisma.transaction.delete({ where: { id } });
    if (before.accountId) await this.recomputeBalance(before.accountId);
  }

  async classifyOverride(userId: string, id: string, dto: ClassifyOverrideDto) {
    await this.getById(userId, id);
    return this.prisma.transaction.update({
      where: { id },
      data: {
        halalStatus: dto.status,
        halalReason: dto.reason ?? 'Overridden by user.',
        halalRuleId: 'user_override',
        classificationOverridden: true,
      },
    });
  }

  /**
   * Re-classify every non-overridden transaction for a user, deduplicated by
   * `(merchant, description, category)`. Returns `{ scanned, groups, updated }`.
   *
   * Caps at the {@link RECLASSIFY_BATCH_CAP} most recent rows per call. The
   * cap and the per-group classification together keep this from blowing the
   * OVH budget on large datasets.
   */
  async reclassifyAll(
    userId: string,
  ): Promise<{ scanned: number; groups: number; updated: number }> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: { locale: true, classificationStrictness: true },
    });
    const locale = (profile?.locale as 'en' | 'fr' | 'ar' | undefined) ?? 'en';
    const strictness =
      (profile?.classificationStrictness as 'strict' | 'balanced' | 'track_only' | undefined) ??
      'balanced';

    const rows = await this.prisma.transaction.findMany({
      where: { userId, classificationOverridden: false },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: RECLASSIFY_BATCH_CAP,
      select: {
        id: true,
        merchant: true,
        description: true,
        category: true,
        amountMillimes: true,
        halalStatus: true,
        halalReason: true,
        halalRuleId: true,
      },
    });

    // Group by (merchant, description, category). One classification per group
    // is reused for every member, avoiding N OVH calls when the same merchant
    // appears 100 times in the history.
    const groups = new Map<
      string,
      { sample: (typeof rows)[number]; ids: string[] }
    >();
    for (const r of rows) {
      const key = `${r.merchant}\x1f${r.description}\x1f${r.category}`;
      const g = groups.get(key);
      if (g) g.ids.push(r.id);
      else groups.set(key, { sample: r, ids: [r.id] });
    }

    let updated = 0;
    for (const [, { sample, ids }] of groups) {
      const c = await this.classifier
        .classify({
          merchant: sample.merchant,
          description: sample.description,
          category: sample.category as (typeof CATEGORIES_ENUM)[number] | undefined,
          amountMillimes: Number(sample.amountMillimes),
          locale,
          strictness,
        })
        .catch((err) => {
          this.logger.warn(
            `Reclassify failed for group ${sample.merchant}: ${(err as Error).message}`,
          );
          return null;
        });
      if (!c) continue;
      // Filter ids in this group whose persisted classification already
      // matches — skipping pointless updates.
      const stale = rows.filter(
        (r) =>
          ids.includes(r.id) &&
          (r.halalStatus !== c.status ||
            r.halalReason !== c.reason ||
            r.halalRuleId !== c.ruleId),
      );
      if (stale.length === 0) continue;
      const result = await this.prisma.transaction.updateMany({
        where: { id: { in: stale.map((r) => r.id) } },
        data: { halalStatus: c.status, halalReason: c.reason, halalRuleId: c.ruleId },
      });
      updated += result.count;
    }
    return { scanned: rows.length, groups: groups.size, updated };
  }

  // ─── helpers ──────────────────────────────────────────────────────────────

  private async assertAccountOwned(userId: string, accountId: string): Promise<void> {
    const a = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { userId: true },
    });
    if (!a) throw new NotFoundException('Account not found');
    if (a.userId !== userId) throw new ForbiddenException();
  }

  private async recomputeBalance(accountId: string): Promise<void> {
    const account = await this.prisma.account.findUnique({ where: { id: accountId } });
    if (!account) return;
    const txs = await this.prisma.transaction.findMany({
      where: { accountId },
      select: { type: true, amountMillimes: true },
    });
    let balance = account.openingBalanceMillimes;
    for (const t of txs) {
      if (t.type === 'income') balance += t.amountMillimes;
      else balance -= t.amountMillimes;
    }
    await this.prisma.account.update({
      where: { id: accountId },
      data: { currentBalanceMillimes: balance },
    });
  }

  /**
   * Pull the OCR line-item names off a receipt, if any. Defensive about the
   * shape of `ocrJson` since it's an untyped Json column. Empty array on any
   * miss (no receipt, no OCR data, wrong shape, foreign user). The classifier
   * uses these to fire alcohol/pork rules against individual items.
   */
  private async loadReceiptLineItems(
    userId: string,
    receiptId: string | null | undefined,
  ): Promise<string[]> {
    if (!receiptId) return [];
    const receipt = await this.prisma.receipt.findUnique({
      where: { id: receiptId },
      select: { userId: true, ocrJson: true },
    });
    if (!receipt || receipt.userId !== userId) return [];
    const ocr = receipt.ocrJson as unknown;
    if (!ocr || typeof ocr !== 'object') return [];
    const items = (ocr as { lineItems?: unknown }).lineItems;
    if (!Array.isArray(items)) return [];
    const names: string[] = [];
    for (const item of items) {
      if (item && typeof item === 'object') {
        const name = (item as { name?: unknown }).name;
        if (typeof name === 'string' && name.trim().length > 0) {
          names.push(name);
        }
      }
    }
    return names;
  }

  /**
   * Returns the round-up to apply (goalId + amount in millimes) if the user
   * has the feature enabled, the transaction is a spend, and the goal isn't
   * already saturated. Returns `null` to skip.
   */
  private async maybeComputeRoundUp(
    userId: string,
    type: 'spend' | 'income',
    amount: bigint,
    profile: {
      roundUpEnabled?: boolean | null;
      defaultRoundUpGoalId?: string | null;
    } | null,
  ): Promise<{ goalId: string; amount: bigint } | null> {
    if (!profile?.roundUpEnabled || !profile.defaultRoundUpGoalId) return null;
    if (type !== 'spend') return null;
    if (amount <= 0n) return null;

    const dt = BigInt(MILLIMES_PER_DT);
    const remainder = amount % dt;
    if (remainder === 0n) return null; // exact-DT spends contribute nothing
    const roundUp = dt - remainder;

    // Skip if it'd push the goal past target.
    const goal = await this.prisma.savingsGoal.findUnique({
      where: { id: profile.defaultRoundUpGoalId },
      select: { id: true, userId: true, currentMillimes: true, targetMillimes: true },
    });
    if (!goal || goal.userId !== userId) return null;
    if (goal.currentMillimes + roundUp > goal.targetMillimes) return null;

    return { goalId: goal.id, amount: roundUp };
  }
}

const CATEGORIES_ENUM = [
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'education',
  'family',
  'charity',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'fees',
  'salary',
  'gift',
  'other',
] as const;
