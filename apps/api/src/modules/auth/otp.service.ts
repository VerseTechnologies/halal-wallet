/**
 * OtpService — phone OTP issuer & verifier.
 *
 * Dev provider logs the code to the console. Codes are stored hashed in the
 * `OtpChallenge` table; only the hash is persisted.
 *
 * Twilio swap is a single-file change: implement `send()` against the Twilio
 * SDK and pick it by env.
 */
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Env } from '../../common/config/env.schema';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 min
const OTP_MAX_ATTEMPTS = 5;

export interface OtpProvider {
  send(phone: string, code: string): Promise<void>;
}

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly provider: OtpProvider;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    const which = config.get('OTP_PROVIDER', { infer: true });
    if (which === 'twilio') {
      this.provider = new TwilioStubProvider(config);
    } else {
      this.provider = new ConsoleOtpProvider(this.logger);
    }
  }

  /**
   * Generate a 6-digit code, hash it, persist, and ask the provider to deliver
   * it. Existing live challenges for the same phone are revoked.
   */
  async requestCode(phone: string, userId?: string): Promise<void> {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = await argon2.hash(code);

    // Invalidate any previous live challenges for this phone.
    await this.prisma.otpChallenge.updateMany({
      where: { target: phone, consumed: false, expiresAt: { gt: new Date() } },
      data: { consumed: true },
    });

    await this.prisma.otpChallenge.create({
      data: {
        userId: userId ?? null,
        target: phone,
        codeHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    await this.provider.send(phone, code);
  }

  /**
   * Verify a code; on success marks the challenge consumed. Counts attempts
   * to deter brute force.
   */
  async verifyCode(phone: string, code: string): Promise<{ userId: string | null }> {
    const challenge = await this.prisma.otpChallenge.findFirst({
      where: {
        target: phone,
        consumed: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!challenge) {
      throw new NotFoundException({
        code: 'otp_not_found',
        message: 'No active OTP challenge for this phone',
      });
    }

    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      await this.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { consumed: true },
      });
      throw new UnauthorizedException({
        code: 'otp_too_many_attempts',
        message: 'Too many attempts — request a new code',
      });
    }

    const ok = await argon2.verify(challenge.codeHash, code);
    if (!ok) {
      await this.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException({
        code: 'otp_invalid',
        message: 'Invalid OTP code',
      });
    }

    await this.prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumed: true },
    });

    return { userId: challenge.userId };
  }
}

// ─── Providers ──────────────────────────────────────────────────────────────

class ConsoleOtpProvider implements OtpProvider {
  constructor(private readonly logger: Logger) {}

  async send(phone: string, code: string): Promise<void> {
    this.logger.warn(`OTP for ${phone}: ${code}`);
  }
}

class TwilioStubProvider implements OtpProvider {
  private readonly logger = new Logger('TwilioOtpProvider');

  constructor(_config: ConfigService<Env, true>) {}

  async send(phone: string, _code: string): Promise<void> {
    // Production wiring left to a follow-up — keep dev experience identical.
    this.logger.warn(`Twilio provider not wired; would have sent OTP to ${phone}`);
  }
}
