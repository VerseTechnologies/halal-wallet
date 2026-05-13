/**
 * Typed error taxonomy for OVH AI Endpoints calls.
 * The `kind` field is what callers should switch on — never the message string.
 */
export type OvhAiErrorKind =
  | 'auth'
  | 'rate_limit'
  | 'timeout'
  | 'server_error'
  | 'network'
  | 'bad_response'
  | 'unknown';

/**
 * Regex matching JWT-shaped bearer tokens (header.payload.signature where the
 * header starts with `e` — almost every JWT begins with `eyJ`). We strip both
 * the literal `Bearer <token>` form and any bare `OVH_AI_API_KEY=<value>` pair
 * before the message is read by callers / log forwarders / DB writers.
 */
const BEARER_RE = /Bearer\s+[A-Za-z0-9._-]+/g;
const ENV_KEY_RE = /OVH_AI_API_KEY\s*=\s*\S+/g;

function sanitizeMessage(msg: string): string {
  if (!msg) return msg;
  return msg
    .replace(BEARER_RE, 'Bearer [REDACTED]')
    .replace(ENV_KEY_RE, 'OVH_AI_API_KEY=[REDACTED]');
}

export class OvhAiError extends Error {
  readonly kind: OvhAiErrorKind;
  readonly status?: number;
  override readonly cause?: unknown;

  constructor(
    kind: OvhAiErrorKind,
    message: string,
    options: { status?: number; cause?: unknown } = {},
  ) {
    super(sanitizeMessage(message));
    this.name = 'OvhAiError';
    this.kind = kind;
    if (options.status !== undefined) this.status = options.status;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}

/**
 * Map an HTTP status code to the right OvhAiError kind.
 *   - 401/403 → auth
 *   - 408/504 → timeout (gateway timeouts are retryable)
 *   - 429    → rate_limit
 *   - 5xx    → server_error (retryable)
 *   - else   → unknown
 */
export function classifyHttpStatus(status: number): OvhAiErrorKind {
  if (status === 401 || status === 403) return 'auth';
  if (status === 408 || status === 504) return 'timeout';
  if (status === 429) return 'rate_limit';
  if (status >= 500 && status < 600) return 'server_error';
  return 'unknown';
}
