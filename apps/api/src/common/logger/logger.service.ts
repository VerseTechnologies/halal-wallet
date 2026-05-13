/**
 * Logger helpers. The OVH API key must never appear in any log line; this
 * module exposes a `redact` helper used by every adapter that touches it.
 */
import { Injectable, Logger } from '@nestjs/common';

const REDACT_KEYS = new Set([
  'authorization',
  'apikey',
  'api_key',
  'ovh_ai_api_key',
  'password',
  'passwordhash',
  'token',
  'refreshtoken',
  'accesstoken',
]);

export function redact<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => redact(v)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (REDACT_KEYS.has(k.toLowerCase())) {
      out[k] = '***';
    } else {
      out[k] = redact(v);
    }
  }
  return out as T;
}

@Injectable()
export class AppLogger extends Logger {
  override debug(message: unknown, ...rest: unknown[]): void {
    super.debug(typeof message === 'string' ? message : JSON.stringify(redact(message)), ...rest);
  }

  override log(message: unknown, ...rest: unknown[]): void {
    super.log(typeof message === 'string' ? message : JSON.stringify(redact(message)), ...rest);
  }
}
