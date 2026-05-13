/**
 * HalalClassifier — rules-first, LLM-fallback classification.
 *
 * Priority (CLAUDE.md):
 *   1. riba         (haram)
 *   2. maysir       (haram)
 *   3. alcohol      (haram)
 *   4. pork         (haram)
 *   5. insurance    (doubtful, unless Takaful)
 *   6. allowlist    (halal)
 *   7. LLM fallback (any of the three)
 *   8. default      → doubtful
 *
 * Strictness:
 *   - `balanced`   — default; LLM confidence ≥ 0.6 accepted.
 *   - `strict`     — be cautious: LLM confidence floor of 0.8; below that → doubtful.
 *   - `track_only` — same classification; UI hides results elsewhere.
 */

import {
  ClassifyInput,
  ClassifyResult,
  type Locale,
} from '@zubbi/types';

import type { OvhAiClient, AiLogger } from '../ovh/client.js';
import type { JsonSchemaSpec } from '../ovh/types.js';
import { OvhAiError } from '../ovh/errors.js';
import { buildRuleContext, ORDERED_RULES } from './rules.js';

export interface HalalClassifierOptions {
  ovh: OvhAiClient;
  /**
   * If `false`, skip the LLM fallback and return the `fallback_default` doubtful
   * result whenever no rule fires. Useful in offline/seed/test paths.
   */
  llmFallback?: boolean;
  /** Optional logger. Defaults to no-op. */
  logger?: AiLogger;
}

const FALLBACK_RESULT: ClassifyResult = {
  status: 'doubtful',
  reason: 'Unable to classify automatically',
  ruleId: 'fallback_default',
  confidence: 0.3,
};

/**
 * JSON schema we ask the LLM to fill. We re-validate with Zod after parsing.
 */
const LLM_RESULT_SCHEMA: JsonSchemaSpec = {
  name: 'halal_classification',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['status', 'reason', 'confidence'],
    properties: {
      status: { type: 'string', enum: ['halal', 'haram', 'doubtful'] },
      reason: { type: 'string', minLength: 1, maxLength: 240 },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
    },
  },
};

export class HalalClassifier {
  private readonly ovh: OvhAiClient;
  private readonly llmFallback: boolean;
  private readonly logger: AiLogger;

  constructor(opts: HalalClassifierOptions) {
    if (!opts.ovh) {
      throw new Error('HalalClassifier: ovh client is required');
    }
    this.ovh = opts.ovh;
    this.llmFallback = opts.llmFallback ?? true;
    this.logger = opts.logger ?? {};
  }

  async classify(input: ClassifyInput): Promise<ClassifyResult> {
    // Validate input — surfaces bad callers early.
    const parsed = ClassifyInput.parse(input);

    const ctx = buildRuleContext(parsed.merchant, parsed.description);

    for (const rule of ORDERED_RULES) {
      const m = rule.fn(ctx);
      if (m) {
        return ClassifyResult.parse({
          status: m.status,
          reason: m.reason,
          ruleId: m.ruleId,
          confidence: m.confidence,
        });
      }
    }

    if (!this.llmFallback) {
      return { ...FALLBACK_RESULT };
    }

    const llmResult = await this.tryLlm(parsed);
    return llmResult ?? { ...FALLBACK_RESULT };
  }

  private async tryLlm(input: ClassifyInput): Promise<ClassifyResult | null> {
    const confidenceFloor = input.strictness === 'strict' ? 0.8 : 0.6;
    const temperature = input.strictness === 'strict' ? 0.1 : 0.2;

    const userPrompt = buildLlmPrompt(input);

    try {
      const out = await this.ovh.chat({
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        jsonSchema: LLM_RESULT_SCHEMA,
        temperature,
        maxTokens: 256,
      });

      if (!out.json || typeof out.json !== 'object') return null;
      const raw = out.json as {
        status?: unknown;
        reason?: unknown;
        confidence?: unknown;
      };

      if (typeof raw.status !== 'string') return null;
      if (
        raw.status !== 'halal' &&
        raw.status !== 'haram' &&
        raw.status !== 'doubtful'
      ) {
        return null;
      }
      if (typeof raw.reason !== 'string' || raw.reason.trim().length === 0) {
        return null;
      }
      const confidence =
        typeof raw.confidence === 'number' &&
        raw.confidence >= 0 &&
        raw.confidence <= 1
          ? raw.confidence
          : 0.5;

      let status: 'halal' | 'haram' | 'doubtful' = raw.status;
      let reason = raw.reason.trim();
      if (confidence < confidenceFloor && status !== 'doubtful') {
        status = 'doubtful';
        reason = `Low confidence (${confidence.toFixed(2)}) — ${reason}`;
      }

      return ClassifyResult.parse({
        status,
        reason,
        ruleId: 'llm_fallback',
        confidence,
      });
    } catch (err) {
      if (err instanceof OvhAiError) {
        this.logger.warn?.('classify.llm.error', { kind: err.kind });
      } else {
        this.logger.warn?.('classify.llm.error', {
          message: (err as Error)?.message ?? 'unknown',
        });
      }
      return null;
    }
  }
}

// ─── prompt building ─────────────────────────────────────────────────────

const SYSTEM_PROMPT = [
  'You are a Sharia-compliance classifier for personal-finance transactions in Tunisia.',
  'Decide if a transaction is `halal`, `haram`, or `doubtful` based on Islamic finance principles:',
  '- haram: riba (interest), maysir (gambling), alcohol, pork, conventional insurance involving gharar.',
  '- doubtful: ambiguous cases — small unknown shops, generic descriptions, mixed-purpose vendors.',
  '- halal: everyday lawful spending (groceries, utilities, transport, healthcare, education, charity, halal restaurants).',
  'Be conservative: when unsure, return `doubtful`. Never label `haram` without clear textual evidence.',
  'Reply ONLY with the JSON object matching the provided schema. No prose, no markdown, no code fences.',
].join('\n');

function buildLlmPrompt(input: ClassifyInput): string {
  const localeHint = localeLabel(input.locale);
  const lines: string[] = [
    `Locale hint: ${localeHint}`,
    `Merchant: ${input.merchant}`,
    `Description: ${input.description || '(none)'}`,
  ];
  if (input.category) lines.push(`Category: ${input.category}`);
  if (typeof input.amountMillimes === 'number') {
    const dt = (input.amountMillimes / 1000).toFixed(3);
    lines.push(`Amount: ${dt} TND`);
  }
  lines.push(`Strictness: ${input.strictness}`);
  lines.push(
    'Return JSON: { "status": "halal"|"haram"|"doubtful", "reason": string, "confidence": number }',
  );
  return lines.join('\n');
}

function localeLabel(locale: Locale): string {
  switch (locale) {
    case 'fr':
      return 'French (fr)';
    case 'ar':
      return 'Arabic (ar)';
    default:
      return 'English (en)';
  }
}
