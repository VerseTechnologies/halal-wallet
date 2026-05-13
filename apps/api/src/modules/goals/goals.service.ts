import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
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

  async addContribution(userId: string, goalId: string, dto: AddContributionDto) {
    const goal = await this.getById(userId, goalId);
    const contribution = await this.prisma.goalContribution.create({
      data: {
        goalId,
        userId,
        amountMillimes: BigInt(dto.amountMillimes),
        source: dto.source ?? 'manual',
        transactionId: dto.transactionId ?? null,
      },
    });
    await this.prisma.savingsGoal.update({
      where: { id: goalId },
      data: { currentMillimes: goal.currentMillimes + BigInt(dto.amountMillimes) },
    });
    return contribution;
  }

  async listContributions(userId: string, goalId: string) {
    await this.getById(userId, goalId);
    return this.prisma.goalContribution.findMany({
      where: { goalId },
      orderBy: { date: 'desc' },
    });
  }
}
