import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthScoreService } from './health.service';
import { ZakatModule } from '../zakat/zakat.module';

@Module({
  imports: [ZakatModule],
  controllers: [HealthController],
  providers: [HealthScoreService],
  exports: [HealthScoreService],
})
export class HealthModule {}
