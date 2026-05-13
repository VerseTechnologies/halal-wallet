import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type {
  AddContributionDto,
  CreateGoalDto,
  UpdateGoalDto,
} from './dto/goal.dto';

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.savingsGoal.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getById(userId: string, id: string) {
    const g = await this.prisma.savingsGoal.findUnique({ where: { id } });
    if (!g) throw new NotFoundException('Goal not found');
    if (g.userId !== userId) throw new ForbiddenException();
    return g;
  }

  create(userId: string, dto: CreateGoalDto) {
    return this.prisma.savingsGoal.create({
      data: {
        userId,
        name: dto.name,
        template: dto.template ?? 'custom',
        targetMillimes: BigInt(dto.targetMillimes),
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        monthlyContributionMillimes: BigInt(dto.monthlyContributionMillimes ?? 0),
        isDefaultRoundUp: dto.isDefaultRoundUp ?? false,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateGoalDto) {
    await this.getById(userId, id);
    return this.prisma.savingsGoal.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.template !== undefined ? { template: dto.template } : {}),
        ...(dto.targetMillimes !== undefined
          ? { targetMillimes: BigInt(dto.targetMillimes) }
          : {}),
        ...(dto.targetDate !== undefined
          ? { targetDate: dto.targetDate ? new Date(dto.targetDate) : null }
          : {}),
        ...(dto.monthlyContributionMillimes !== undefined
          ? {
              monthlyContributionMillimes: BigInt(dto.monthlyContributionMillimes),
            }
          : {}),
        ...(dto.isDefaultRoundUp !== undefined
          ? { isDefaultRoundUp: dto.isDefaultRoundUp }
          : {}),
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getById(userId, id);
    await this.prisma.savingsGoal.delete({ where: { id } });
  }

  /**
   * Add a contribution and bump the goal's `currentMillimes` atomically via
   * `{ increment }` inside `$transaction`. Two concurrent contributions will
   * each persist independently — no read-then-write race.
   *
   * Overflow guard: rejects if the new total would push past the goal target.
   */
  async addContribution(userId: string, goalId: string, dto: AddContributionDto) {
    const goal = await this.getById(userId, goalId);
    const amount = BigInt(dto.amountMillimes);
    if (amount <= 0n) {
      throw new BadRequestException({ code: 'amount_invalid', message: 'amount must be > 0' });
    }
    if (goal.currentMillimes + amount > goal.targetMillimes) {
      throw new BadRequestException({
        code: 'goal_overflow',
        message: 'Contribution would exceed the goal target',
      });
    }
    const [contribution] = await this.prisma.$transaction([
      this.prisma.goalContribution.create({
        data: {
          goalId,
          userId,
          amountMillimes: amount,
          source: dto.source ?? 'manual',
          transactionId: dto.transactionId ?? null,
        },
      }),
      this.prisma.savingsGoal.update({
        where: { id: goalId },
        data: { currentMillimes: { increment: amount } },
      }),
    ]);
    return contribution;
  }

  async listContributions(userId: string, goalId: string) {
    await this.getById(userId, goalId);
    return this.prisma.goalContribution.findMany({
      where: { goalId },
      orderBy: { date: 'desc' },
    });
  }

  /**
   * Delete a contribution and decrement the goal's `currentMillimes`
   * atomically. Both rows must belong to the supplied user/goal — throws
   * otherwise.
   */
  async removeContribution(
    userId: string,
    goalId: string,
    contributionId: string,
  ): Promise<void> {
    await this.getById(userId, goalId);
    const contribution = await this.prisma.goalContribution.findUnique({
      where: { id: contributionId },
    });
    if (!contribution) throw new NotFoundException('Contribution not found');
    if (contribution.goalId !== goalId || contribution.userId !== userId) {
      throw new ForbiddenException();
    }
    await this.prisma.$transaction([
      this.prisma.goalContribution.delete({ where: { id: contributionId } }),
      this.prisma.savingsGoal.update({
        where: { id: goalId },
        data: { currentMillimes: { decrement: contribution.amountMillimes } },
      }),
    ]);
  }
}
