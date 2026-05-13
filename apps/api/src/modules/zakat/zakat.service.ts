/**
 * ZakatService — live computation of Zakat state.
 *
 * Math (all values are integer millimes — never floats):
 *   - nisab            = goldPriceMillimesPerGram * 85
 *   - gross            = cash + gold(value) + silver(value) + inventory + receivables
 *   - deductible       = sum of all `deductible` assets
 *   - net              = gross - deductible
 *   - haul             = 354 lunar days; elapsed = clamp(days since nisabReachedAt, 0..354)
 *   - haulComplete     = nisabReachedAt != null && haulDaysElapsed >= 354 && net >= nisab
 *   - zakatDueMillimes = haulComplete ? floor(net * 0.025) : 0
 *
 * Nisab lifecycle (Islamic ruling on the lunar year):
 *   - When wealth first crosses nisab (`nisabReachedAt === null` && net >= nisab)
 *     we stamp `nisabReachedAt = now()`. The haul countdown starts ticking.
 *   - If wealth then dips back under nisab (`nisabReachedAt !== null` &&
 *     net < nisab) the lunar year resets: `nisabReachedAt = null`. The haul
 *     restarts the next time wealth crosses nisab again. This matches the
 *     classical jurisprudence on continuity of nisab across the haul.
 *   - Paying Zakat (`markPaid`) also resets `nisabReachedAt = now()`.
 *
 * Silver math:
 *   - `silver_grams` assets multiply the stored `units` by
 *     `silverPriceMillimesPerGram` and add to gross. A user can override the
 *     raw `valueMillimes` if they prefer market value over computed.
 *
 * Gold price safety:
 *   - A zero / negative gold price would make nisab 0, charging Zakat on
 *     every millime. We force a 240_000n (240 DT/g) fallback if that happens.
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { MarkZakatPaidDto, UpsertZakatAssetDto } from './dto/zakat.dto';

const HAUL_DAYS = 354;
const NISAB_GOLD_GRAMS = 85n;
const ZAKAT_RATE_NUM = 25n; // 2.5% as 25/1000
const ZAKAT_RATE_DEN = 1000n;
const DEFAULT_GOLD_PRICE = 240_000n; // 240 DT/g
const DEFAULT_SILVER_PRICE = 3_500n; // 3.5 DT/g

export interface ZakatBreakdownRow {
  type: string;
  valueMillimes: bigint;
  /** Integer percent share of gross (0..100). Rows sum to 100. */
  sharePct: number;
}

export interface ZakatStateResult {
  userId: string;
  nisabReachedAt: string | null;
  goldPriceMillimesPerGram: bigint;
  silverPriceMillimesPerGram: bigint;
  nisabMillimes: bigint;
  haulDays: number;
  haulDaysElapsed: number;
  haulComplete: boolean;
  nextDueAt: string | null;
  netZakatableMillimes: bigint;
  zakatDueMillimes: bigint;
  breakdown: ZakatBreakdownRow[];
}

@Injectable()
export class ZakatService {
  constructor(private readonly prisma: PrismaService) {}

  async getState(userId: string): Promise<ZakatStateResult> {
    let state = await this.prisma.zakatState.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    // Sanity-guard the prices: a 0 or negative gold price would zero the nisab
    // and charge Zakat on every millime; clamp to fallback. Same for silver.
    let goldPrice = state.goldPriceMillimesPerGram;
    if (goldPrice <= 0n) goldPrice = DEFAULT_GOLD_PRICE;
    let silverPrice = state.silverPriceMillimesPerGram;
    if (silverPrice <= 0n) silverPrice = DEFAULT_SILVER_PRICE;

    const assets = await this.prisma.zakatAsset.findMany({ where: { userId } });

    let gross = 0n;
    let deductible = 0n;
    // Pre-build the breakdown without share, then largest-remainder round.
    const rows: Array<{ type: string; valueMillimes: bigint }> = [];
    for (const a of assets) {
      if (a.type === 'deductible') {
        deductible += a.valueMillimes;
        continue;
      } else if (a.type === 'gold_grams') {
        // Convert grams to millimes via stored gold price. Units are in
        // grams (Float) — multiply by 1000 then divide back to millimes-of-gram
        // for precision below 1g.
        const milliGrams = BigInt(Math.floor((a.units ?? 0) * 1000));
        const value = (milliGrams * goldPrice) / 1000n;
        gross += value;
        rows.push({ type: a.type, valueMillimes: value });
        continue;
      } else if (a.type === 'silver_grams') {
        // Prefer the computed value (units × silverPrice). The stored
        // `valueMillimes` is treated as a manual override if `units == null`.
        let value: bigint;
        if (a.units !== null && a.units !== undefined) {
          const milliGrams = BigInt(Math.floor(a.units * 1000));
          value = (milliGrams * silverPrice) / 1000n;
        } else {
          value = a.valueMillimes;
        }
        gross += value;
        rows.push({ type: a.type, valueMillimes: value });
        continue;
      }
      // Cash, inventory, receivables: stored as raw millimes.
      gross += a.valueMillimes;
      rows.push({ type: a.type, valueMillimes: a.valueMillimes });
    }
    const net = gross - deductible;

    const nisab = goldPrice * NISAB_GOLD_GRAMS;
    const now = new Date();

    // Nisab lifecycle: auto-set on first cross, auto-null on drop below.
    let nisabReachedAt = state.nisabReachedAt;
    if (nisabReachedAt === null && net >= nisab && nisab > 0n) {
      // Crossed for the first time — start the haul countdown.
      state = await this.prisma.zakatState.update({
        where: { userId },
        data: { nisabReachedAt: now },
      });
      nisabReachedAt = state.nisabReachedAt;
    } else if (nisabReachedAt !== null && net < nisab) {
      // Wealth dropped below nisab — the haul resets (Islamic ruling).
      state = await this.prisma.zakatState.update({
        where: { userId },
        data: { nisabReachedAt: null },
      });
      nisabReachedAt = state.nisabReachedAt;
    }

    let haulDaysElapsed = 0;
    if (nisabReachedAt) {
      const elapsedMs = now.getTime() - nisabReachedAt.getTime();
      haulDaysElapsed = Math.max(
        0,
        Math.min(HAUL_DAYS, Math.floor(elapsedMs / (24 * 3600 * 1000))),
      );
    }
    const haulComplete =
      nisabReachedAt !== null && haulDaysElapsed >= HAUL_DAYS && net >= nisab;

    let zakatDue = 0n;
    if (haulComplete) {
      zakatDue = (net * ZAKAT_RATE_NUM) / ZAKAT_RATE_DEN;
    }

    const nextDueAt = nisabReachedAt
      ? new Date(nisabReachedAt.getTime() + HAUL_DAYS * 24 * 3600 * 1000).toISOString()
      : null;

    // Largest-remainder integer-percent rounding so all rows sum to exactly 100.
    const breakdown = computeIntegerShares(rows, gross);

    return {
      userId,
      nisabReachedAt: nisabReachedAt?.toISOString() ?? null,
      goldPriceMillimesPerGram: goldPrice,
      silverPriceMillimesPerGram: silverPrice,
      nisabMillimes: nisab,
      haulDays: state.haulDays ?? HAUL_DAYS,
      haulDaysElapsed,
      haulComplete,
      nextDueAt,
      // Floor the returned net at zero so UI display never shows a negative
      // "zakatable" balance (raw net is consumed internally for haul/zakat
      // math above before this point).
      netZakatableMillimes: net < 0n ? 0n : net,
      zakatDueMillimes: zakatDue < 0n ? 0n : zakatDue,
      breakdown,
    };
  }

  listAssets(userId: string) {
    return this.prisma.zakatAsset.findMany({
      where: { userId },
      orderBy: { type: 'asc' },
    });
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

/**
 * Largest-remainder rounding: distribute 100 integer percentage points across
 * rows such that the sum is exactly 100. If gross is zero, every row gets 0.
 */
function computeIntegerShares(
  rows: Array<{ type: string; valueMillimes: bigint }>,
  gross: bigint,
): ZakatBreakdownRow[] {
  if (rows.length === 0) return [];
  if (gross <= 0n) {
    return rows.map((r) => ({ ...r, sharePct: 0 }));
  }
  // Compute exact share * 100 in float, then floor and distribute remainders
  // to the rows with the largest fractional parts.
  const exact = rows.map((r) => (Number(r.valueMillimes) / Number(gross)) * 100);
  const floors = exact.map((x) => Math.floor(x));
  let remaining = 100 - floors.reduce((s, n) => s + n, 0);
  const remainders = exact.map((x, i) => ({ i, frac: x - floors[i]! }));
  remainders.sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainders.length && remaining > 0; k++) {
    floors[remainders[k]!.i]! += 1;
    remaining -= 1;
  }
  return rows.map((r, i) => ({ ...r, sharePct: floors[i]! }));
}
