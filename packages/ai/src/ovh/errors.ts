/**
 * Typed error taxonomy for OVH AI Endpoints calls.
 * The `kind` field is what callers should switch on — never the message string.
 */
export type OvhAiErrorKind =
  | 'auth'
  | 'rate_limit'
  | 'timeout'
  | 'bad_response'
  | 'unknown';

export class OvhAiError extends Error {
  readonly kind: OvhAiErrorKind;
  readonly status?: number;
  override readonly cause?: unknown;

  constructor(
    kind: OvhAiErrorKind,
    message: string,
    options: { status?: number; cause?: unknown } = {},
  ) {
    super(message);
    this.name = 'OvhAiError';
    this.kind = kind;
    if (options.status !== undefined) this.status = options.status;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}

/**
 * Map an HTTP status code (or aborted fetch) to the right OvhAiError kind.
 */
export function classifyHttpStatus(status: number): OvhAiErrorKind {
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate_limit';
  return 'unknown';
}
