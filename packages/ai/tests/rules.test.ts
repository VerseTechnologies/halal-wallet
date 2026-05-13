/**
 * Unit tests for every classification rule.
 *
 * Each rule gets at least one positive (rule must fire) and one negative
 * (rule must NOT fire on innocent text). Tests use the normalized context
 * builder so we exercise both diacritic-stripping and the priority-order
 * helpers in real-world combinations.
 */

import { describe, it, expect } from 'vitest';

import {
  buildRuleContext,
  checkRiba,
  checkMaysir,
  checkAlcohol,
  checkPork,
  checkInsurance,
  checkAllowlist,
  containsKeyword,
  normalizeForMatch,
  ORDERED_RULES,
} from '../src/classify/rules.js';

function ctxOf(merchant: string, description = '') {
  return buildRuleContext(merchant, description);
}

describe('normalizeForMatch', () => {
  it('strips diacritics and lowercases', () => {
    expect(normalizeForMatch('Intérêt')).toBe('interet');
    expect(normalizeForMatch('Café SIDI Bou Saïd')).toBe('cafe sidi bou said');
  });

  it('collapses whitespace', () => {
    expect(normalizeForMatch('  multiple   spaces\t\nhere  ')).toBe(
      'multiple spaces here',
    );
  });

  it('preserves Arabic letters (combining marks may be stripped)', () => {
    // NFD decomposition can split a precomposed letter into base + combining
    // hamza/etc. The base letters must remain so substring matching still works.
    const out = normalizeForMatch('فائدة');
    expect(out).toContain('ف');
    expect(out).toContain('د');
  });
});

describe('containsKeyword', () => {
  it('uses word boundary for single ASCII words (no false positive on "barbershop")', () => {
    expect(containsKeyword('barbershop downtown', 'bar')).toBe(false);
    expect(containsKeyword('le bar du coin', 'bar')).toBe(true);
  });

  it('falls back to substring for multi-word phrases', () => {
    expect(containsKeyword('site de paris sportifs en ligne', 'paris sportifs')).toBe(true);
  });

  it('matches Arabic substrings (no word boundary)', () => {
    // pre-normalize the haystack so we exercise the substring fallback
    const hay = normalizeForMatch('شركة فائدة محدودة');
    expect(containsKeyword(hay, 'فائدة')).toBe(true);
  });
});

describe('rule 1 — riba (interest)', () => {
  it('flags English "interest charge" as haram', () => {
    const m = checkRiba(ctxOf('Bank ABC', 'monthly interest charge'));
    expect(m?.status).toBe('haram');
    expect(m?.ruleId).toBe('riba');
  });

  it('flags French "intérêt" with diacritics', () => {
    const m = checkRiba(ctxOf('Banque XYZ', 'Frais intérêt mensuel'));
    expect(m?.status).toBe('haram');
  });

  it('flags "agios"', () => {
    const m = checkRiba(ctxOf('Banque', 'Agios de septembre'));
    expect(m?.status).toBe('haram');
  });

  it('flags Arabic فائدة', () => {
    const m = checkRiba(ctxOf('بنك', 'فائدة شهرية'));
    expect(m?.status).toBe('haram');
  });

  it('does NOT flag innocent grocery line', () => {
    expect(checkRiba(ctxOf('Carrefour', 'pain et lait'))).toBeNull();
  });
});

describe('rule 2 — maysir (gambling)', () => {
  it('flags "Loterie Nationale"', () => {
    const m = checkMaysir(ctxOf('Loterie Nationale', 'achat ticket'));
    expect(m?.status).toBe('haram');
    expect(m?.ruleId).toBe('maysir');
  });

  it('flags multi-word "paris sportifs"', () => {
    const m = checkMaysir(ctxOf('Site X', 'paris sportifs en ligne'));
    expect(m?.status).toBe('haram');
  });

  it('flags 1xbet as haram', () => {
    const m = checkMaysir(ctxOf('1xbet', ''));
    expect(m?.status).toBe('haram');
  });

  it('does NOT flag "casino royale movie ticket"... wait, casino keyword IS in list', () => {
    // Sanity: confirm that the rule is greedy on `casino`. If you watch a
    // movie called "Casino Royale" we'd flag it. This is the documented
    // priority-order behaviour — the user can override.
    const m = checkMaysir(ctxOf('Cinema', 'Casino Royale ticket'));
    expect(m?.status).toBe('haram');
  });

  it('does NOT flag plain "Paris" (the city) when no "sportifs" follows', () => {
    expect(checkMaysir(ctxOf('Voyage Paris', 'billet de train'))).toBeNull();
  });
});

describe('rule 3 — alcohol', () => {
  it('flags "Bar Le Capitole" as haram', () => {
    const m = checkAlcohol(ctxOf('Bar Le Capitole', 'soirée'));
    expect(m?.status).toBe('haram');
  });

  it('flags "Wine Cellar" as haram', () => {
    const m = checkAlcohol(ctxOf('Wine Cellar', ''));
    expect(m?.status).toBe('haram');
  });

  it('does NOT flag "Barbershop" (no word-boundary match on "bar")', () => {
    expect(checkAlcohol(ctxOf('Barbershop Tunis', 'coupe'))).toBeNull();
  });

  it('does NOT flag a normal restaurant description', () => {
    expect(checkAlcohol(ctxOf('Restaurant El Walima', 'couscous'))).toBeNull();
  });
});

describe('rule 4 — pork', () => {
  it('flags "charcuterie" merchant as haram', () => {
    const m = checkPork(ctxOf('Charcuterie Parisienne', ''));
    expect(m?.status).toBe('haram');
  });

  it('flags "bacon" in description', () => {
    const m = checkPork(ctxOf('Diner', 'bacon and eggs'));
    expect(m?.status).toBe('haram');
  });

  it('does NOT flag halal butcher', () => {
    expect(checkPork(ctxOf('Boucherie El Hilal', 'viande'))).toBeNull();
  });
});

describe('rule 5 — insurance (gharar)', () => {
  it('flags "assurance auto" as doubtful', () => {
    const m = checkInsurance(ctxOf('Compagnie Assurance Star', 'assurance auto'));
    expect(m?.status).toBe('doubtful');
    expect(m?.ruleId).toBe('insurance');
  });

  it('does NOT flag Takaful insurance', () => {
    expect(
      checkInsurance(ctxOf('Takaful Tunisie', 'assurance auto takaful')),
    ).toBeNull();
  });

  it('does NOT flag random merchant with no "assurance"', () => {
    expect(checkInsurance(ctxOf('Carrefour', 'courses'))).toBeNull();
  });
});

describe('rule 6 — merchant allowlist', () => {
  it('flags Carrefour as halal', () => {
    const m = checkAllowlist(ctxOf('Carrefour Lac', 'courses'));
    expect(m?.status).toBe('halal');
    expect(m?.ruleId).toBe('merchant_allowlist');
  });

  it('flags STEG (utility) as halal', () => {
    const m = checkAllowlist(ctxOf('STEG', 'facture'));
    expect(m?.status).toBe('halal');
  });

  it('flags Pharmacie as halal', () => {
    const m = checkAllowlist(ctxOf('Pharmacie Centrale', 'médicaments'));
    expect(m?.status).toBe('halal');
  });

  it('does NOT flag unknown merchant', () => {
    expect(checkAllowlist(ctxOf('Boutique Inconnue', ''))).toBeNull();
  });
});

describe('priority order — ORDERED_RULES', () => {
  it('runs in the documented order (riba → maysir → alcohol → pork → insurance → allowlist)', () => {
    expect(ORDERED_RULES.map((r) => r.id)).toEqual([
      'riba',
      'maysir',
      'alcohol',
      'pork',
      'insurance',
      'merchant_allowlist',
    ]);
  });

  it('riba fires before allowlist (interest on a Carrefour card)', () => {
    const ctx = buildRuleContext('Carrefour Bank', 'interest charge');
    // Walk through rules manually to mimic the classifier.
    let hit = null as ReturnType<(typeof ORDERED_RULES)[number]['fn']>;
    for (const r of ORDERED_RULES) {
      hit = r.fn(ctx);
      if (hit) break;
    }
    expect(hit?.ruleId).toBe('riba');
  });
});
