import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ZakatService } from './zakat.service';
import { MarkZakatPaidDto, UpsertZakatAssetDto } from './dto/zakat.dto';

@Controller('zakat')
@UseGuards(JwtAuthGuard)
export class ZakatController {
  constructor(private readonly zakat: ZakatService) {}

  @Get('state')
  getState(@CurrentUser('id') userId: string) {
    return this.zakat.getState(userId);
  }

  @Put('assets')
  upsertAsset(@CurrentUser('id') userId: string, @Body() dto: UpsertZakatAssetDto) {
    return this.zakat.upsertAsset(userId, dto);
  }

  @Post('pay')
  pay(@CurrentUser('id') userId: string, @Body() dto: MarkZakatPaidDto) {
    return this.zakat.markPaid(userId, dto);
  }

  @Get('history')
  history(@CurrentUser('id') userId: string) {
    return this.zakat.history(userId);
  }
}
