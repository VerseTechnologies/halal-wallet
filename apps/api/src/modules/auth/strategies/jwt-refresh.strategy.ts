/**
 * Refresh-token strategy. Reads the refresh token from the request body so
 * mobile clients don't need cookies. Validation just checks signature; the
 * one-time-use semantics are enforced in AuthService.refresh().
 */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import type { Request } from 'express';
import type { Env } from '../../../common/config/env.schema';

export interface RefreshPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(config: ConfigService<Env, true>) {
    super({
      jwtFromRequest: (req: Request) => {
        const body = req.body as Record<string, unknown> | undefined;
        const token = body?.refreshToken;
        return typeof token === 'string' ? token : null;
      },
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_REFRESH_SECRET', { infer: true }),
      passReqToCallback: false,
    });
  }

  async validate(payload: RefreshPayload): Promise<RefreshPayload> {
    return payload;
  }
}
