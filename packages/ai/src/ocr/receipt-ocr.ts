/**
 * ReceiptOcr — vision-based receipt extraction with strict JSON enforcement.
 *
 * Flow:
 *   1. Send image + system prompt + user prompt to the OVH vision model with
 *      a JSON-schema response format.
 *   2. Parse the returned JSON.
 *   3. Validate via the `ReceiptOcrResult` Zod schema from `@zubbi/types`.
 *   4. If validation fails, retry ONCE with the error message appended to the
 *      prompt. If still fails, throw `OvhAiError('bad_response', ...)`.
 */

import {
  ReceiptOcrResult,
  Locale,
  type Locale as LocaleT,
} from '@zubbi/types';

import type { OvhAiClient, AiLogger } from '../ovh/client.js';
import type { JsonSchemaSpec } from '../ovh/types.js';
import { OvhAiError } from '../ovh/errors.js';
import {
  OCR_SYSTEM_PROMPT,
  buildOcrUserPrompt,
  buildOcrRetryPrompt,
} from './prompts.js';

export interface ReceiptOcrOptions {
  ovh: OvhAiClient;
  logger?: AiLogger;
}

export interface ReceiptOcrInput {
  imageBase64: string;
  mimeType: string;
  locale?: LocaleT;
}

const CATEGORY_ENUM = [
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'education',
  'family',
  'charity',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'fees',
  'salary',
  'gift',
  'other',
] as const;

/**
 * JSON schema enforced server-side by OVH. We intentionally make `category`,
 * `lineItems`, `rawText`, and `confidence` required (with nullable where
 * appropriate) so the model has to return a complete object.
 */
const OCR_JSON_SCHEMA: JsonSchemaSpec = {
  name: 'receipt_extraction',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'merchant',
      'date',
      'totalMillimes',
      'currency',
      'category',
      'lineItems',
      'rawText',
      'confidence',
    ],
    properties: {
      merchant: { type: 'string', minLength: 1 },
      date: { type: ['string', 'null'] },
      totalMillimes: { type: 'integer' },
      currency: { type: 'string' },
      category: { type: ['string', 'null'], enum: [...CATEGORY_ENUM, null] },
      lineItems: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'totalMillimes'],
          properties: {
            name: { type: 'string' },
            qty: { type: 'number' },
            unitPriceMillimes: { type: 'integer' },
            totalMillimes: { type: 'integer' },
          },
        },
      },
      rawText: { type: 'string' },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
    },
  },
};

export class ReceiptOcr {
  private readonly ovh: OvhAiClient;
  private readonly logger: AiLogger;

  constructor(opts: ReceiptOcrOptions) {
    if (!opts.ovh) {
      throw new Error('ReceiptOcr: ovh client is required');
    }
    this.ovh = opts.ovh;
    this.logger = opts.logger ?? {};
  }

  async extract(input: ReceiptOcrInput): Promise<ReceiptOcrResult> {
    if (!input.imageBase64) {
      throw new OvhAiError('bad_response', 'extract: imageBase64 is required');
    }
    if (!input.mimeType) {
      throw new OvhAiError('bad_response', 'extract: mimeType is required');
    }
    const locale: LocaleT = Locale.parse(input.locale ?? 'fr');

    const firstPrompt = `${OCR_SYSTEM_PROMPT}\n\n${buildOcrUserPrompt(locale)}`;
    const firstRaw = await this.callVision(input, firstPrompt);
    const firstValidation = ReceiptOcrResult.safeParse(firstRaw);
    if (firstValidation.success) {
      return firstValidation.data;
    }

    const firstError = formatZodErrors(firstValidation.error);
    this.logger.warn?.('ocr.validation_failed', {
      attempt: 1,
      message: firstError.slice(0, 200),
    });

    const retryPrompt = `${OCR_SYSTEM_PROMPT}\n\n${buildOcrRetryPrompt(locale, firstError)}`;
    const secondRaw = await this.callVision(input, retryPrompt);
    const secondValidation = ReceiptOcrResult.safeParse(secondRaw);
    if (secondValidation.success) {
      return secondValidation.data;
    }

    const finalError = formatZodErrors(secondValidation.error);
    this.logger.warn?.('ocr.validation_failed', {
      attempt: 2,
      message: finalError.slice(0, 200),
    });
    throw new OvhAiError(
      'bad_response',
      `Receipt OCR result failed validation after retry: ${finalError.slice(0, 300)}`,
    );
  }

  private async callVision(
    input: ReceiptOcrInput,
    prompt: string,
  ): Promise<unknown> {
    const out = await this.ovh.vision({
      imageBase64: input.imageBase64,
      mimeType: input.mimeType,
      prompt,
      jsonSchema: OCR_JSON_SCHEMA,
      temperature: 0,
      maxTokens: 1024,
    });
    if (out.json === undefined) {
      // Should not happen — `jsonSchema` was provided.
      throw new OvhAiError(
        'bad_response',
        'Vision response missing parsed JSON payload',
      );
    }
    return out.json;
  }
}

// ─── helpers ─────────────────────────────────────────────────────────────

interface ZodLikeError {
  issues?: Array<{ path?: Array<string | number>; message?: string }>;
}

function formatZodErrors(err: unknown): string {
  const z = err as ZodLikeError;
  if (!z?.issues || z.issues.length === 0) {
    return (err as Error)?.message ?? 'unknown validation error';
  }
  return z.issues
    .map((i) => {
      const path = (i.path ?? []).join('.');
      return path ? `${path}: ${i.message ?? ''}` : (i.message ?? '');
    })
    .filter(Boolean)
    .join('; ');
}
