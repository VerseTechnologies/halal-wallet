/**
 * BudgetsService — read budgets for a month with spent-to-date computed live
 * from the matching Transactions in that month.
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { UpsertBudgetDto } from './dto/budget.dto';

export interface BudgetWithSpend {
  userId: string;
  category: string;
  month: string;
  limitMillimes: bigint;
  spentMillimes: bigint;
  rolloverEnabled: boolean;
}

@Injectable()
export class BudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForMonth(userId: string, month: string): Promise<BudgetWithSpend[]> {
    const budgets = await this.prisma.budget.findMany({
      where: { userId, month },
      orderBy: { category: 'asc' },
    });
    if (budgets.length === 0) return [];

    const { start, end } = monthRange(month);
    const txAgg = await this.prisma.transaction.groupBy({
      by: ['category'],
      where: {
        userId,
        type: 'spend',
        date: { gte: start, lt: end },
        category: { in: budgets.map((b) => b.category) },
      },
      _sum: { amountMillimes: true },
    });
    const spentByCategory = new Map<string, bigint>();
    for (const row of txAgg) {
      spentByCategory.set(row.category, row._sum.amountMillimes ?? BigInt(0));
    }
    return budgets.map((b) => ({
      userId: b.userId,
      category: b.category,
      month: b.month,
      limitMillimes: b.limitMillimes,
      spentMillimes: spentByCategory.get(b.category) ?? BigInt(0),
      rolloverEnabled: b.rolloverEnabled,
    }));
  }

  async upsert(userId: string, dto: UpsertBudgetDto): Promise<BudgetWithSpend> {
    await this.prisma.budget.upsert({
      where: {
        userId_category_month: { userId, category: dto.category, month: dto.month },
      },
      create: {
        userId,
        category: dto.category,
        month: dto.month,
        limitMillimes: BigInt(dto.limitMillimes),
        rolloverEnabled: dto.rolloverEnabled ?? false,
      },
      update: {
        limitMillimes: BigInt(dto.limitMillimes),
        rolloverEnabled: dto.rolloverEnabled ?? false,
      },
    });
    const list = await this.listForMonth(userId, dto.month);
    const row = list.find((b) => b.category === dto.category);
    return row!;
  }
}

function monthRange(month: string): { start: Date; end: Date } {
  const [yStr, mStr] = month.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 1));
  return { start, end };
}
