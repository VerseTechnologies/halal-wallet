import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user) throw new NotFoundException('User not found');
    const { passwordHash, ...rest } = user;
    void passwordHash;
    return rest;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    // If the caller is enabling round-up or setting a default goal, make sure
    // the referenced goal belongs to them — otherwise reject with 400.
    if (dto.defaultRoundUpGoalId) {
      const goal = await this.prisma.savingsGoal.findUnique({
        where: { id: dto.defaultRoundUpGoalId },
        select: { userId: true },
      });
      if (!goal || goal.userId !== userId) {
        throw new BadRequestException({
          code: 'goal_not_owned',
          message: 'defaultRoundUpGoalId must reference one of your savings goals',
        });
      }
    }

    const profile = await this.prisma.profile.upsert({
      where: { userId },
      create: {
        userId,
        fullName: dto.fullName ?? 'New user',
        locale: dto.locale ?? 'en',
        classificationStrictness: dto.classificationStrictness ?? 'balanced',
        monthlyIncomeRange: dto.monthlyIncomeRange ?? 'unspecified',
        employmentType: dto.employmentType ?? 'unspecified',
        ageRange: dto.ageRange ?? 'unspecified',
        goals: dto.goals ?? [],
        roundUpEnabled: dto.roundUpEnabled ?? false,
        defaultRoundUpGoalId: dto.defaultRoundUpGoalId ?? null,
        onboardingComplete: dto.onboardingComplete ?? false,
      },
      update: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
        ...(dto.classificationStrictness !== undefined
          ? { classificationStrictness: dto.classificationStrictness }
          : {}),
        ...(dto.monthlyIncomeRange !== undefined
          ? { monthlyIncomeRange: dto.monthlyIncomeRange }
          : {}),
        ...(dto.employmentType !== undefined
          ? { employmentType: dto.employmentType }
          : {}),
        ...(dto.ageRange !== undefined ? { ageRange: dto.ageRange } : {}),
        ...(dto.goals !== undefined ? { goals: dto.goals } : {}),
        ...(dto.roundUpEnabled !== undefined ? { roundUpEnabled: dto.roundUpEnabled } : {}),
        ...(dto.defaultRoundUpGoalId !== undefined
          ? { defaultRoundUpGoalId: dto.defaultRoundUpGoalId }
          : {}),
        ...(dto.onboardingComplete !== undefined
          ? { onboardingComplete: dto.onboardingComplete }
          : {}),
      },
    });
    return profile;
  }
}
