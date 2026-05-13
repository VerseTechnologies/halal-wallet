/**
 * Rule evaluators for halal classification.
 *
 * Each rule examines a normalized {merchant, description} pair and returns a
 * `RuleMatch` if it fires, or `null` if it doesn't. The classifier runs them
 * in priority order (see `classifier.ts`) and stops at the first match.
 *
 * Matching is:
 *   - case-insensitive
 *   - diacritic-insensitive (NFD + strip combining marks)
 *   - whitespace-tolerant
 *   - word-boundary anchored where the language permits. For non-Latin scripts
 *     (e.g. Arabic `فائدة`) and multi-word phrases (`paris sportifs`) the
 *     anchored `\b` regex doesn't apply cleanly, so we fall back to a literal
 *     substring check on the normalized text.
 */

import {
  HALAL_KEYWORDS_BY_RULE,
  KNOWN_HALAL_MERCHANTS,
  type HalalStatus,
} from '@zubbi/types';

export type RuleId =
  | 'riba'
  | 'maysir'
  | 'alcohol'
  | 'pork'
  | 'insurance'
  | 'merchant_allowlist'
  | 'llm_fallback'
  | 'fallback_default';

export interface RuleMatch {
  status: HalalStatus;
  ruleId: RuleId;
  reason: string;
  /** Keyword or merchant that triggered the rule, useful for logging. */
  matchedTerm: string;
  /** Confidence the rule itself reports — LLM fallback may override. */
  confidence: number;
}

/**
 * Normalize text for matching:
 *   - lowercase
 *   - NFD-decompose then strip combining diacritics
 *   - collapse whitespace
 *
 * This makes `Intérêt` and `interet` and `INTERET` all collide.
 */
export function normalizeForMatch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True if `keyword` appears in `haystack`. Uses a word-boundary regex when the
 * keyword is a single ASCII word; otherwise falls back to substring inclusion
 * (needed for Arabic, multi-word phrases like "paris sportifs", etc).
 *
 * `haystack` is expected to already be normalized by `normalizeForMatch`.
 */
export function containsKeyword(haystack: string, keyword: string): boolean {
  if (!haystack || !keyword) return false;
  const nKey = normalizeForMatch(keyword);
  if (!nKey) return false;
  const singleAsciiWord = /^[a-z0-9]+$/.test(nKey);
  if (singleAsciiWord) {
    const re = new RegExp(`\\b${escapeRegExp(nKey)}\\b`, 'i');
    return re.test(haystack);
  }
  return haystack.includes(nKey);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface RuleContext {
  merchant: string;
  description: string;
  /** Pre-normalized merchant for cheap reuse across rules. */
  merchantN: string;
  /** Pre-normalized description. */
  descriptionN: string;
  /** Combined merchant + description, normalized. */
  combinedN: string;
}

export function buildRuleContext(merchant: string, description: string): RuleContext {
  const merchantN = normalizeForMatch(merchant);
  const descriptionN = normalizeForMatch(description);
  return {
    merchant,
    description,
    merchantN,
    descriptionN,
    combinedN: `${merchantN} ${descriptionN}`.trim(),
  };
}

// ─── individual rules ────────────────────────────────────────────────────

/** 1. Riba: interest, overdraft fees, agios — checked on merchant + description. */
export function checkRiba(ctx: RuleContext): RuleMatch | null {
  for (const kw of HALAL_KEYWORDS_BY_RULE.riba) {
    if (containsKeyword(ctx.combinedN, kw)) {
      return {
        status: 'haram',
        ruleId: 'riba',
        reason: `Interest-related charge detected ("${kw}") — riba is haram.`,
        matchedTerm: kw,
        confidence: 0.98,
      };
    }
  }
  return null;
}

/** 2. Maysir: gambling, lotteries, sports betting. */
export function checkMaysir(ctx: RuleContext): RuleMatch | null {
  for (const kw of HALAL_KEYWORDS_BY_RULE.maysir) {
    if (containsKeyword(ctx.combinedN, kw)) {
      return {
        status: 'haram',
        ruleId: 'maysir',
        reason: `Gambling-related activity detected ("${kw}") — maysir is haram.`,
        matchedTerm: kw,
        confidence: 0.97,
      };
    }
  }
  return null;
}

/**
 * 3. Alcohol: bars, breweries, wine. Restricted to merchant text so that
 * incidental words in a description (e.g. "barbershop") don't false-positive
 * via the `bar` substring — `containsKeyword` uses `\b` for single ASCII
 * words but to be extra safe we still scope to merchant.
 */
export function checkAlcohol(ctx: RuleContext): RuleMatch | null {
  for (const kw of HALAL_KEYWORDS_BY_RULE.alcohol) {
    if (containsKeyword(ctx.merchantN, kw)) {
      return {
        status: 'haram',
        ruleId: 'alcohol',
        reason: `Merchant associated with alcohol ("${kw}") — haram.`,
        matchedTerm: kw,
        confidence: 0.95,
      };
    }
  }
  return null;
}

/** 4. Pork. */
export function checkPork(ctx: RuleContext): RuleMatch | null {
  for (const kw of HALAL_KEYWORDS_BY_RULE.pork) {
    if (containsKeyword(ctx.combinedN, kw)) {
      return {
        status: 'haram',
        ruleId: 'pork',
        reason: `Pork-related item detected ("${kw}") — haram.`,
        matchedTerm: kw,
        confidence: 0.95,
      };
    }
  }
  return null;
}

/**
 * 5. Conventional insurance → doubtful (gharar). Skipped when "takaful" is
 * present (Sharia-compliant mutual insurance).
 */
export function checkInsurance(ctx: RuleContext): RuleMatch | null {
  for (const kw of HALAL_KEYWORDS_BY_RULE.insurance) {
    if (!containsKeyword(ctx.combinedN, kw)) continue;
    if (ctx.combinedN.includes('takaful') || ctx.combinedN.includes('تكافل')) {
      // Sharia-compliant — fall through to allowlist / LLM.
      return null;
    }
    return {
      status: 'doubtful',
      ruleId: 'insurance',
      reason:
        'Conventional insurance involves gharar (uncertainty); verify if Takaful.',
      matchedTerm: kw,
      confidence: 0.7,
    };
  }
  return null;
}

/** 6. Known-halal merchant allowlist (merchant text only). */
export function checkAllowlist(ctx: RuleContext): RuleMatch | null {
  for (const merchant of KNOWN_HALAL_MERCHANTS) {
    if (containsKeyword(ctx.merchantN, merchant)) {
      return {
        status: 'halal',
        ruleId: 'merchant_allowlist',
        reason: `Merchant "${merchant}" is on the halal allowlist.`,
        matchedTerm: merchant,
        confidence: 0.9,
      };
    }
  }
  return null;
}

/** Ordered evaluator list used by the classifier. */
export const ORDERED_RULES: ReadonlyArray<{
  id: RuleId;
  fn: (ctx: RuleContext) => RuleMatch | null;
}> = [
  { id: 'riba', fn: checkRiba },
  { id: 'maysir', fn: checkMaysir },
  { id: 'alcohol', fn: checkAlcohol },
  { id: 'pork', fn: checkPork },
  { id: 'insurance', fn: checkInsurance },
  { id: 'merchant_allowlist', fn: checkAllowlist },
];
