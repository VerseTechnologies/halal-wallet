/**
 * ZakatService — live computation of Zakat state.
 *
 * Math:
 *   - net = sum(cash + gold + silver + inventory + receivables) - sum(deductible)
 *   - nisab = goldPriceMillimesPerGram * 85
 *   - haul = 354 lunar days; elapsed = clamp(days since nisabReachedAt, 0..354)
 *   - haulComplete = nisabReachedAt != null && haulDaysElapsed >= 354 && net >= nisab
 *   - zakatDue = haulComplete ? floor(net * 0.025) : 0
 *
 * Paying zakat resets `nisabReachedAt = now()` to start a fresh lunar year.
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { MarkZakatPaidDto, UpsertZakatAssetDto } from './dto/zakat.dto';

const HAUL_DAYS = 354;
const NISAB_GOLD_GRAMS = 85n;
const ZAKAT_RATE_NUM = 25n; // 2.5% as 25/1000
const ZAKAT_RATE_DEN = 1000n;
const LUNAR_MONTH_MS = (354 / 12) * 24 * 3600 * 1000;

export interface ZakatStateResult {
  userId: string;
  nisabReachedAt: string | null;
  goldPriceMillimesPerGram: bigint;
  nisabMillimes: bigint;
  haulDays: number;
  haulDaysElapsed: number;
  haulComplete: boolean;
  nextDueAt: string | null;
  netZakatableMillimes: bigint;
  zakatDueMillimes: bigint;
  breakdown: Array<{ type: string; valueMillimes: bigint; share: number }>;
}

@Injectable()
export class ZakatService {
  constructor(private readonly prisma: PrismaService) {}

  async getState(userId: string): Promise<ZakatStateResult> {
    const state = await this.prisma.zakatState.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    const assets = await this.prisma.zakatAsset.findMany({ where: { userId } });

    let gross = 0n;
    let deductible = 0n;
    const breakdown: Array<{ type: string; valueMillimes: bigint; share: number }> = [];
    for (const a of assets) {
      if (a.type === 'deductible') {
        deductible += a.valueMillimes;
      } else if (a.type === 'gold_grams') {
        // Convert grams to millimes via stored gold price.
        const grams = BigInt(Math.floor((a.units ?? 0) * 1000)); // millis of a gram
        const value = (grams * state.goldPriceMillimesPerGram) / 1000n;
        gross += value;
        breakdown.push({ type: a.type, valueMillimes: value, share: 0 });
        continue;
      } else if (a.type === 'silver_grams') {
        // Silver price not stored separately; treat valueMillimes as authoritative.
        gross += a.valueMillimes;
      } else {
        gross += a.valueMillimes;
      }
      breakdown.push({ type: a.type, valueMillimes: a.valueMillimes, share: 0 });
    }
    const net = gross - deductible;

    // Fill in `share` (rounded fraction of gross).
    const grossNum = Number(gross);
    if (grossNum > 0) {
      for (const b of breakdown) {
        b.share = Math.round((Number(b.valueMillimes) / grossNum) * 100) / 100;
      }
    }

    const nisab = state.goldPriceMillimesPerGram * NISAB_GOLD_GRAMS;
    const now = Date.now();
    let haulDaysElapsed = 0;
    if (state.nisabReachedAt) {
      const elapsedMs = now - state.nisabReachedAt.getTime();
      haulDaysElapsed = Math.max(
        0,
        Math.min(HAUL_DAYS, Math.floor(elapsedMs / (24 * 3600 * 1000))),
      );
    }
    const haulComplete =
      state.nisabReachedAt !== null &&
      haulDaysElapsed >= HAUL_DAYS &&
      net >= nisab;

    let zakatDue = 0n;
    if (haulComplete) {
      zakatDue = (net * ZAKAT_RATE_NUM) / ZAKAT_RATE_DEN;
    }

    const nextDueAt =
      state.nisabReachedAt
        ? new Date(state.nisabReachedAt.getTime() + HAUL_DAYS * 24 * 3600 * 1000).toISOString()
        : null;

    return {
      userId,
      nisabReachedAt: state.nisabReachedAt?.toISOString() ?? null,
      goldPriceMillimesPerGram: state.goldPriceMillimesPerGram,
      nisabMillimes: nisab,
      haulDays: HAUL_DAYS,
      haulDaysElapsed,
      haulComplete,
      nextDueAt,
      netZakatableMillimes: net,
      zakatDueMillimes: zakatDue < 0n ? 0n : zakatDue,
      breakdown,
    };
  }

  /**
   * Upsert one asset row by type. Replaces value+units. If the user uses
   * `gold_grams`, prefer setting `units`; we keep `valueMillimes` as 0 in that
   * case to avoid double-counting.
   */
  async upsertAsset(userId: string, dto: UpsertZakatAssetDto) {
    const existing = await this.prisma.zakatAsset.findFirst({
      where: { userId, type: dto.type },
    });
    if (existing) {
      return this.prisma.zakatAsset.update({
        where: { id: existing.id },
        data: {
          valueMillimes: dto.valueMillimes !== undefined ? BigInt(dto.valueMillimes) : undefined,
          units: dto.units ?? null,
          note: dto.note ?? null,
        },
      });
    }
    return this.prisma.zakatAsset.create({
      data: {
        userId,
        type: dto.type,
        valueMillimes: BigInt(dto.valueMillimes ?? 0),
        units: dto.units ?? null,
        note: dto.note ?? null,
      },
    });
  }

  async markPaid(userId: string, dto: MarkZakatPaidDto) {
    const paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();
    const payment = await this.prisma.zakatPayment.create({
      data: {
        userId,
        amountMillimes: BigInt(dto.amountMillimes),
        paidAt,
        recipientNote: dto.recipientNote ?? null,
      },
    });
    // Reset haul: nisabReachedAt = now()
    await this.prisma.zakatState.upsert({
      where: { userId },
      update: { nisabReachedAt: new Date() },
      create: { userId, nisabReachedAt: new Date() },
    });
    return payment;
  }

  history(userId: string) {
    return this.prisma.zakatPayment.findMany({
      where: { userId },
      orderBy: { paidAt: 'desc' },
    });
  }
}
// LUNAR_MONTH_MS retained for potential UI projections; not used in current math.
void LUNAR_MONTH_MS;
