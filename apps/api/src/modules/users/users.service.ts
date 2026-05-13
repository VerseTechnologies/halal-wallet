import { Injectable, NotFoundException } from '@nestjs/common';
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
        ...(dto.onboardingComplete !== undefined
          ? { onboardingComplete: dto.onboardingComplete }
          : {}),
      },
    });
    return profile;
  }
}
