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

/**
 * Regex patterns used to scrub secrets out of free-form strings (stack traces,
 * error messages, OVH error bodies). Kept module-level so we don't recompile
 * them on every call.
 *
 *   - `Bearer ey...` — JWT-shaped bearer tokens (OVH AI keys begin with `ey`).
 *     We also strip non-JWT bearer values to be safe.
 *   - `OVH_AI_API_KEY=<value>` — env-var-shaped leaks from process.env dumps.
 */
const JWT_BEARER_RE = /Bearer\s+ey[A-Za-z0-9._-]+/g;
const BEARER_RE = /Bearer\s+[A-Za-z0-9._-]+/g;
const ENV_KEY_RE = /OVH_AI_API_KEY\s*=\s*\S+/g;

/**
 * Scrub bearer tokens and OVH key env-var pairs from any free-form string
 * before it is persisted (e.g. into `Receipt.ocrError`) or sent to a log
 * forwarder. Idempotent.
 */
export function sanitizeForPersistence(msg: string): string {
  if (!msg) return msg;
  return msg
    .replace(JWT_BEARER_RE, 'Bearer [REDACTED]')
    .replace(BEARER_RE, 'Bearer [REDACTED]')
    .replace(ENV_KEY_RE, 'OVH_AI_API_KEY=[REDACTED]');
}

export function redact<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return sanitizeForPersistence(value) as unknown as T;
  }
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
    super.debug(
      typeof message === 'string'
        ? sanitizeForPersistence(message)
        : JSON.stringify(redact(message)),
      ...rest,
    );
  }

  override log(message: unknown, ...rest: unknown[]): void {
    super.log(
      typeof message === 'string'
        ? sanitizeForPersistence(message)
        : JSON.stringify(redact(message)),
      ...rest,
    );
  }
}
