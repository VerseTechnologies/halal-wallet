/**
 * AuthService — signup, login, refresh rotation, logout, OTP-driven phone
 * verification. Password hashes use argon2id.
 *
 * All three entry points (signup, login, otp/verify) return the same shape
 * `{ user, profile, tokens }` so the web/mobile clients can `setSession`
 * uniformly. The stripped user never carries `passwordHash`.
 */
import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Env } from '../../common/config/env.schema';
import type { SignupDto } from './dto/signup.dto';
import type { LoginDto } from './dto/login.dto';
import { OtpService } from './otp.service';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
}

export interface StrippedUser {
  id: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: Date;
}

export interface AuthBundle {
  user: StrippedUser;
  profile: unknown;
  tokens: IssuedTokens;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+216\d{8}$/;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly otp: OtpService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthBundle> {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email.toLowerCase() }, { phone: dto.phone }] },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'account_exists',
        message: 'An account already exists with that email or phone',
      });
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const created = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        phone: dto.phone,
        passwordHash,
        profile: {
          create: {
            fullName: dto.fullName,
            locale: dto.locale ?? 'en',
            onboardingComplete: false,
          },
        },
        zakatState: {
          create: { goldPriceMillimesPerGram: BigInt(240_000) },
        },
      },
      include: { profile: true },
    });

    // Kick off phone OTP (dev = console log)
    await this.otp.requestCode(dto.phone, created.id).catch((err) => {
      this.logger.error(`Failed to send signup OTP for ${dto.phone}`, err as Error);
    });

    const tokens = await this.issueTokens({
      id: created.id,
      email: created.email,
      phone: created.phone,
    });
    return {
      user: stripUser(created),
      profile: created.profile,
      tokens,
    };
  }

  async login(dto: LoginDto): Promise<AuthBundle> {
    const where = EMAIL_RE.test(dto.identifier)
      ? { email: dto.identifier.toLowerCase() }
      : PHONE_RE.test(dto.identifier)
        ? { phone: dto.identifier }
        : null;
    if (!where) {
      throw new UnauthorizedException({
        code: 'invalid_credentials',
        message: 'Invalid email/phone or password',
      });
    }

    const user = await this.prisma.user.findUnique({
      where,
      include: { profile: true },
    });
    if (!user) {
      // Constant-time-ish: still run a verify against a dummy hash to mask timing.
      await argon2
        .verify(
          '$argon2id$v=19$m=65536,t=3,p=4$ZHVtbXlkdW1teWR1bW15$IPRC7QvDS3+lY4yQNlAW5wmiQQUQp1A6GtsLBxbN6e8',
          dto.password,
        )
        .catch(() => undefined);
      throw new UnauthorizedException({
        code: 'invalid_credentials',
        message: 'Invalid email/phone or password',
      });
    }

    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) {
      throw new UnauthorizedException({
        code: 'invalid_credentials',
        message: 'Invalid email/phone or password',
      });
    }

    // Defensive: every authenticated user should have a profile row. If the
    // record is missing (e.g. a partial seed), create a blank one so the
    // contract holds.
    let profile = user.profile;
    if (!profile) {
      profile = await this.prisma.profile.create({
        data: { userId: user.id, fullName: 'New user', onboardingComplete: false },
      });
    }

    const tokens = await this.issueTokens({
      id: user.id,
      email: user.email,
      phone: user.phone,
    });
    return { user: stripUser(user), profile, tokens };
  }

  /**
   * Rotate the refresh token atomically: invalidate the supplied one and mint
   * a fresh pair. Uses `updateMany` so concurrent refresh attempts can't both
   * revoke and reissue — only one race winner survives.
   */
  async refresh(refreshToken: string): Promise<IssuedTokens> {
    type Payload = { sub: string; jti: string; type: 'refresh' };
    let payload: Payload;
    try {
      payload = await this.jwt.verifyAsync<Payload>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException({ code: 'invalid_refresh', message: 'Refresh token invalid' });
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException({ code: 'invalid_refresh', message: 'Wrong token type' });
    }

    const tokenHash = hashToken(refreshToken);

    // Atomic revoke: returns count=1 only for the winner of the race.
    const result = await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (result.count !== 1) {
      throw new UnauthorizedException({
        code: 'invalid_refresh',
        message: 'Refresh token revoked or expired',
      });
    }

    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored) {
      throw new UnauthorizedException({ code: 'invalid_refresh', message: 'Refresh token missing' });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: stored.userId },
      select: { id: true, email: true, phone: true },
    });
    if (!user) {
      throw new UnauthorizedException({ code: 'invalid_refresh', message: 'User missing' });
    }
    return this.issueTokens(user);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * After a successful OTP verification, mark phone as verified, ensure the
   * profile exists, mint a fresh token pair, and return the `{user, profile,
   * tokens}` bundle so the client can put the session in a single hop.
   */
  async completeOtpVerification(phone: string): Promise<AuthBundle | null> {
    const user = await this.prisma.user.findUnique({
      where: { phone },
      include: { profile: true },
    });
    if (!user) return null;

    if (!user.phoneVerified) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { phoneVerified: true },
      });
      user.phoneVerified = true;
    }

    let profile = user.profile;
    if (!profile) {
      profile = await this.prisma.profile.create({
        data: { userId: user.id, fullName: 'New user', onboardingComplete: false },
      });
    }

    const tokens = await this.issueTokens({
      id: user.id,
      email: user.email,
      phone: user.phone,
    });

    return { user: stripUser(user), profile, tokens };
  }

  async issueTokens(user: {
    id: string;
    email: string;
    phone: string;
  }): Promise<IssuedTokens> {
    const accessTtl = this.config.get('JWT_ACCESS_TTL', { infer: true });
    const refreshTtl = this.config.get('JWT_REFRESH_TTL', { infer: true });

    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email, phone: user.phone, type: 'access' as const },
      {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        // `@nestjs/jwt` types `expiresIn` as `ms.StringValue | number` — our env
        // strings ("15m", "30d") are valid but the literal-type union doesn't
        // accept arbitrary strings, so we cast.
        expiresIn: accessTtl as unknown as number,
      },
    );

    const jti = randomUUID();
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, jti, type: 'refresh' as const },
      {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        expiresIn: refreshTtl as unknown as number,
      },
    );

    const tokenHash = hashToken(refreshToken);
    const refreshExpiresAt = new Date(Date.now() + parseDurationMs(refreshTtl));
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: refreshExpiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      accessExpiresIn: Math.floor(parseDurationMs(accessTtl) / 1000),
    };
  }
}

function stripUser(user: {
  id: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: Date;
}): StrippedUser {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    createdAt: user.createdAt,
  };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Parse "15m" / "30d" / "12h" / "60s" -> ms. */
function parseDurationMs(value: string): number {
  const m = /^(\d+)\s*([smhd])$/.exec(value.trim());
  if (!m) {
    const asNumber = Number(value);
    if (!Number.isFinite(asNumber)) {
      throw new Error(`Invalid duration: ${value}`);
    }
    return asNumber * 1000;
  }
  const [, qty, unit] = m;
  const n = Number(qty);
  switch (unit) {
    case 's':
      return n * 1000;
    case 'm':
      return n * 60_000;
    case 'h':
      return n * 3_600_000;
    case 'd':
      return n * 86_400_000;
    default:
      throw new Error(`Invalid duration unit: ${unit}`);
  }
}
