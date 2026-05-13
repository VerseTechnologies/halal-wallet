import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { HealthScoreService } from './health.service';

@Controller()
export class HealthController {
  constructor(private readonly health: HealthScoreService) {}

  /** Liveness — separate from /health/score (the financial score endpoint). */
  @Get('healthz')
  healthz(): { ok: true; ts: string } {
    return { ok: true, ts: new Date().toISOString() };
  }

  @Get('health/score')
  @UseGuards(JwtAuthGuard)
  score(@CurrentUser('id') userId: string) {
    return this.health.compute(userId);
  }
}
