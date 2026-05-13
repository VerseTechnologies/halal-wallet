/**
 * Recursively walks the response payload and converts any `bigint` value to a
 * JSON-safe representation.
 *
 * Money on the wire is integer **millimes**; the Zod contract in `@zubbi/types`
 * declares `Millimes = z.number().int()`. To keep client-side arithmetic sane,
 * we emit BigInts as plain JSON numbers whenever the value fits inside
 * `Number.MAX_SAFE_INTEGER` (2^53 − 1). Only values above that threshold fall
 * back to a decimal string — at which point the caller is responsible for
 * BigInt handling. 1 billion DT = 1 trillion millimes, comfortably under the
 * safe-integer ceiling, so all realistic money values stay numeric.
 *
 * Date instances also pass through (serialized via ISO string) and we recurse
 * through arrays and nested plain objects.
 */
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

@Injectable()
export class BigintSerializerInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => transform(data)));
  }
}

function transform(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'bigint') {
    // Try to round-trip via Number first; only fall back to string when the
    // value is outside the safe-integer range.
    const asNumber = Number(value);
    if (Number.isSafeInteger(asNumber) && BigInt(asNumber) === value) {
      return asNumber;
    }
    return value.toString();
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(transform);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = transform(v);
    }
    return out;
  }
  return value;
}
