/**
 * OvhAiClient — thin wrapper around OVH AI Endpoints' OpenAI-compatible API.
 *
 * Design notes
 * ------------
 * - Uses Node 20+ native `fetch`. No axios, no node-fetch, no OpenAI SDK.
 * - Defends against the documented OVH base-URL quirk: callers sometimes provide
 *   `https://...kepler.../v1`, sometimes without the suffix. We strip a trailing
 *   `/v1` and any trailing `/`, then append `/v1/<endpoint>` ourselves.
 * - Never logs the API key. Authorization header is redacted before logging.
 * - Throws typed `OvhAiError` so callers can switch on `err.kind`.
 * - Strict JSON output uses `response_format: { type: 'json_schema', strict: true }`.
 *   The OVH docs note that bare `json_object` mode lets the model omit fields.
 */

import { OvhAiError, classifyHttpStatus } from './errors.js';
import type {
  AnyChatMessage,
  ChatCompletionResponse,
  ChatRequestBody,
  ChatTextMessage,
  ChatVisionMessage,
  EmbeddingsRequestBody,
  EmbeddingsResponse,
  JsonSchemaSpec,
} from './types.js';

/**
 * Minimal logger interface so consumers can plug in their own without us
 * depending on a logging library. Defaults to no-op.
 */
export interface AiLogger {
  debug?(msg: string, meta?: Record<string, unknown>): void;
  warn?(msg: string, meta?: Record<string, unknown>): void;
  error?(msg: string, meta?: Record<string, unknown>): void;
}

const noopLogger: AiLogger = {};

export interface OvhAiClientOptions {
  baseUrl: string;
  apiKey: string;
  textModel: string;
  visionModel: string;
  embeddingModel: string;
  /** Per-request timeout. Defaults to 30s. */
  timeoutMs?: number;
  /** Optional logger. Defaults to no-op (never writes to stdout). */
  logger?: AiLogger;
  /** Injectable fetch — used in tests. Defaults to global fetch. */
  fetchImpl?: typeof fetch;
}

export interface ChatInput {
  messages: AnyChatMessage[];
  jsonSchema?: JsonSchemaSpec;
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

export interface ChatOutput {
  content: string;
  /** Parsed JSON content when `jsonSchema` was provided. */
  json?: unknown;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface VisionInput {
  imageBase64: string;
  mimeType: string;
  prompt: string;
  jsonSchema?: JsonSchemaSpec;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface VisionOutput {
  content: string;
  json?: unknown;
}

export interface EmbedOutput {
  vectors: number[][];
  dimension: number;
}

/**
 * Normalize an OVH base URL. Accepts:
 *   - https://oai.endpoints.kepler.ai.cloud.ovh.net
 *   - https://oai.endpoints.kepler.ai.cloud.ovh.net/
 *   - https://oai.endpoints.kepler.ai.cloud.ovh.net/v1
 *   - https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/
 * Returns the host without any `/v1` suffix and without a trailing slash.
 */
export function normalizeBaseUrl(raw: string): string {
  let url = raw.trim();
  // Strip trailing slashes repeatedly
  while (url.endsWith('/')) url = url.slice(0, -1);
  // Strip trailing /v1 if present
  if (url.toLowerCase().endsWith('/v1')) {
    url = url.slice(0, -3);
  }
  // Strip any slashes that surfaced after removing /v1
  while (url.endsWith('/')) url = url.slice(0, -1);
  return url;
}

export class OvhAiClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly textModel: string;
  private readonly visionModel: string;
  private readonly embeddingModel: string;
  private readonly timeoutMs: number;
  private readonly logger: AiLogger;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: OvhAiClientOptions) {
    if (!opts.baseUrl) {
      throw new OvhAiError('unknown', 'OvhAiClient: baseUrl is required');
    }
    if (!opts.apiKey) {
      throw new OvhAiError('auth', 'OvhAiClient: apiKey is required');
    }
    if (!opts.textModel) {
      throw new OvhAiError('unknown', 'OvhAiClient: textModel is required');
    }
    if (!opts.visionModel) {
      throw new OvhAiError('unknown', 'OvhAiClient: visionModel is required');
    }
    if (!opts.embeddingModel) {
      throw new OvhAiError('unknown', 'OvhAiClient: embeddingModel is required');
    }

    this.baseUrl = normalizeBaseUrl(opts.baseUrl);
    this.apiKey = opts.apiKey;
    this.textModel = opts.textModel;
    this.visionModel = opts.visionModel;
    this.embeddingModel = opts.embeddingModel;
    this.timeoutMs = opts.timeoutMs ?? 30_000;
    this.logger = opts.logger ?? noopLogger;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  // ─── chat ───────────────────────────────────────────────────────────────

  async chat(input: ChatInput): Promise<ChatOutput> {
    const body: ChatRequestBody = {
      model: input.model ?? this.textModel,
      messages: input.messages,
    };
    if (input.temperature !== undefined) body.temperature = input.temperature;
    if (input.maxTokens !== undefined) body.max_tokens = input.maxTokens;
    if (input.jsonSchema) {
      body.response_format = {
        type: 'json_schema',
        json_schema: { strict: true, ...input.jsonSchema },
      };
    }

    const raw = await this.post<ChatCompletionResponse>(
      '/v1/chat/completions',
      body,
    );

    const message = raw.choices?.[0]?.message;
    const content = (message?.content ?? '').trim();
    if (!content) {
      throw new OvhAiError(
        'bad_response',
        'OVH chat returned an empty completion',
        { cause: raw },
      );
    }

    const out: ChatOutput = {
      content,
      usage: {
        promptTokens: raw.usage?.prompt_tokens ?? 0,
        completionTokens: raw.usage?.completion_tokens ?? 0,
        totalTokens: raw.usage?.total_tokens ?? 0,
      },
    };

    if (input.jsonSchema) {
      out.json = this.parseJsonContent(content);
    }
    return out;
  }

  // ─── vision ────────────────────────────────────────────────────────────

  async vision(input: VisionInput): Promise<VisionOutput> {
    if (!input.imageBase64) {
      throw new OvhAiError('bad_response', 'vision: imageBase64 is required');
    }
    if (!input.mimeType) {
      throw new OvhAiError('bad_response', 'vision: mimeType is required');
    }
    const message: ChatVisionMessage = {
      role: 'user',
      content: [
        { type: 'text', text: input.prompt },
        {
          type: 'image_url',
          image_url: {
            url: `data:${input.mimeType};base64,${input.imageBase64}`,
          },
        },
      ],
    };

    const body: ChatRequestBody = {
      model: input.model ?? this.visionModel,
      messages: [message],
    };
    if (input.temperature !== undefined) body.temperature = input.temperature;
    if (input.maxTokens !== undefined) body.max_tokens = input.maxTokens;
    if (input.jsonSchema) {
      body.response_format = {
        type: 'json_schema',
        json_schema: { strict: true, ...input.jsonSchema },
      };
    }

    const raw = await this.post<ChatCompletionResponse>(
      '/v1/chat/completions',
      body,
    );

    const content = (raw.choices?.[0]?.message?.content ?? '').trim();
    if (!content) {
      throw new OvhAiError(
        'bad_response',
        'OVH vision returned an empty completion',
        { cause: raw },
      );
    }

    const out: VisionOutput = { content };
    if (input.jsonSchema) {
      out.json = this.parseJsonContent(content);
    }
    return out;
  }

  // ─── embeddings ────────────────────────────────────────────────────────

  async embed(texts: string[], model?: string): Promise<EmbedOutput> {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new OvhAiError(
        'bad_response',
        'embed: texts must be a non-empty array',
      );
    }
    const body: EmbeddingsRequestBody = {
      model: model ?? this.embeddingModel,
      input: texts,
    };
    const raw = await this.post<EmbeddingsResponse>('/v1/embeddings', body);
    const data = raw.data;
    if (!Array.isArray(data) || data.length === 0) {
      throw new OvhAiError('bad_response', 'OVH embeddings returned no data', {
        cause: raw,
      });
    }
    const vectors: number[][] = [];
    for (const row of data) {
      const v = row.embedding;
      if (!Array.isArray(v)) {
        throw new OvhAiError(
          'bad_response',
          'OVH embeddings row missing `embedding` array',
          { cause: row },
        );
      }
      vectors.push(v);
    }
    const dimension = vectors[0]?.length ?? 0;
    return { vectors, dimension };
  }

  // ─── internals ─────────────────────────────────────────────────────────

  /**
   * POST a JSON body to `<baseUrl><path>` with auth, timeout, and typed errors.
   * `path` must start with `/v1/...`.
   */
  private async post<T>(path: string, body: unknown): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    // Build headers without ever logging the bearer.
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${this.apiKey}`,
    };

    this.logger.debug?.('ovh.request', {
      url,
      method: 'POST',
      // Redact the auth header in any future log forwarders.
      headers: { ...headers, authorization: 'Bearer [REDACTED]' },
    });

    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      if (isAbortError(err)) {
        throw new OvhAiError(
          'timeout',
          `OVH request timed out after ${this.timeoutMs}ms`,
          { cause: err },
        );
      }
      throw new OvhAiError(
        'unknown',
        `OVH request failed: ${(err as Error)?.message ?? 'network error'}`,
        { cause: err },
      );
    }
    clearTimeout(timer);

    if (!res.ok) {
      const text = await safeReadText(res);
      const kind = classifyHttpStatus(res.status);
      this.logger.warn?.('ovh.error', { status: res.status, kind });
      throw new OvhAiError(
        kind,
        `OVH ${res.status} ${res.statusText}: ${truncate(text, 500)}`,
        { status: res.status },
      );
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch (err) {
      throw new OvhAiError('bad_response', 'OVH returned non-JSON body', {
        cause: err,
      });
    }
    return json as T;
  }

  private parseJsonContent(content: string): unknown {
    try {
      return JSON.parse(content);
    } catch (err) {
      // The OVH strict json_schema mode normally guarantees pure JSON, but if
      // the model wraps it (rare), strip code fences and retry once.
      const stripped = stripCodeFences(content);
      try {
        return JSON.parse(stripped);
      } catch (innerErr) {
        throw new OvhAiError(
          'bad_response',
          'OVH chat content was not valid JSON',
          { cause: innerErr ?? err },
        );
      }
    }
  }
}

// ─── helpers ─────────────────────────────────────────────────────────────

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  return name === 'AbortError' || name === 'TimeoutError';
}

async function safeReadText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return '';
  }
}

function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  return `${s.slice(0, n)}…`;
}

function stripCodeFences(s: string): string {
  const trimmed = s.trim();
  if (trimmed.startsWith('```')) {
    const withoutOpen = trimmed.replace(/^```(?:json)?\s*/i, '');
    const withoutClose = withoutOpen.replace(/```\s*$/, '');
    return withoutClose.trim();
  }
  return trimmed;
}

// Re-export message shape helpers for callers that build messages by hand.
export type { ChatTextMessage, ChatVisionMessage, AnyChatMessage };
