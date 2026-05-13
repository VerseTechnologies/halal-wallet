/**
 * TransactionsService — CRUD + halal classification + reclassify-all.
 *
 * Money:
 *   - amountMillimes is stored as a non-negative bigint magnitude.
 *   - The `type` column ('spend' | 'income') carries the direction.
 *   - currentBalanceMillimes on Account is recalculated on every mutation.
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
import { PrismaService } from '../../common/prisma/prisma.service';
import { HALAL_CLASSIFIER } from '../ai/ai.module';
import type {
  ClassifyOverrideDto,
  CreateTransactionDto,
  TransactionFilterDto,
  UpdateTransactionDto,
} from './dto/transaction.dto';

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
      select: { locale: true, classificationStrictness: true },
    });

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
    });

    const amount = BigInt(Math.abs(dto.amountMillimes));
    const tx = await this.prisma.transaction.create({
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

    if (dto.accountId) await this.recomputeBalance(dto.accountId);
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

    // Recompute balance(s) — both old and new account if moved.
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
   * Re-classify every non-overridden transaction for a user. Returns counts.
   */
  async reclassifyAll(userId: string): Promise<{ scanned: number; updated: number }> {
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
      select: {
        id: true,
        merchant: true,
        description: true,
        category: true,
        amountMillimes: true,
        halalStatus: true,
        halalRuleId: true,
      },
    });

    let updated = 0;
    for (const row of rows) {
      const c = await this.classifier
        .classify({
          merchant: row.merchant,
          description: row.description,
          category: row.category as (typeof CATEGORIES_ENUM)[number] | undefined,
          amountMillimes: Number(row.amountMillimes),
          locale,
          strictness,
        })
        .catch((err) => {
          this.logger.warn(`Reclassify failed for tx ${row.id}: ${(err as Error).message}`);
          return null;
        });
      if (!c) continue;
      if (c.status === row.halalStatus && c.ruleId === row.halalRuleId) continue;
      await this.prisma.transaction.update({
        where: { id: row.id },
        data: { halalStatus: c.status, halalReason: c.reason, halalRuleId: c.ruleId },
      });
      updated += 1;
    }
    return { scanned: rows.length, updated };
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
