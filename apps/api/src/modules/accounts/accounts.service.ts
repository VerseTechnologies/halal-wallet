import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { CreateAccountDto, UpdateAccountDto } from './dto/create-account.dto';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.account.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getById(userId: string, id: string) {
    const a = await this.prisma.account.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('Account not found');
    if (a.userId !== userId) throw new ForbiddenException();
    return a;
  }

  create(userId: string, dto: CreateAccountDto) {
    const opening = BigInt(dto.openingBalanceMillimes ?? 0);
    return this.prisma.account.create({
      data: {
        userId,
        name: dto.name,
        source: dto.source ?? 'manual',
        bankName: dto.bankName ?? null,
        openingBalanceMillimes: opening,
        currentBalanceMillimes: opening,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateAccountDto) {
    await this.getById(userId, id);
    return this.prisma.account.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.bankName !== undefined ? { bankName: dto.bankName ?? null } : {}),
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getById(userId, id);
    await this.prisma.account.delete({ where: { id } });
  }
}
