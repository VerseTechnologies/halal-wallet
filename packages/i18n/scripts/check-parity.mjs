#!/usr/bin/env node
/**
 * check-parity.mjs
 *
 * Validates that `en` keys ⊇ `fr` keys and `en` keys ⊇ `ar` keys
 * across every namespace, and that fr/ar do not introduce keys
 * that are missing in en.
 *
 * Exits with code 1 if any namespace has missing or extra keys.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(__dirname, '..', 'src');

const locales = ['en', 'fr', 'ar'];

function loadLocale(locale) {
  const dir = join(srcDir, locale);
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const ns = {};
  for (const file of files) {
    const namespace = file.replace(/\.json$/, '');
    const raw = readFileSync(join(dir, file), 'utf8');
    try {
      ns[namespace] = JSON.parse(raw);
    } catch (err) {
      console.error(`✖ Invalid JSON in ${locale}/${file}: ${err.message}`);
      process.exit(1);
    }
  }
  return ns;
}

const bundles = Object.fromEntries(locales.map((l) => [l, loadLocale(l)]));

const totals = {};
let totalEn = 0;
for (const locale of locales) {
  let count = 0;
  for (const ns of Object.keys(bundles[locale])) {
    count += Object.keys(bundles[locale][ns]).length;
  }
  totals[locale] = count;
  if (locale === 'en') totalEn = count;
}

console.log('Key counts:');
for (const locale of locales) {
  console.log(`  ${locale}: ${totals[locale]}`);
}

let hadError = false;

const enNamespaces = Object.keys(bundles.en).sort();

for (const other of ['fr', 'ar']) {
  const otherNamespaces = Object.keys(bundles[other]).sort();

  // Namespace parity
  const missingNs = enNamespaces.filter((n) => !otherNamespaces.includes(n));
  const extraNs = otherNamespaces.filter((n) => !enNamespaces.includes(n));
  if (missingNs.length || extraNs.length) {
    hadError = true;
    if (missingNs.length) console.error(`✖ ${other}: missing namespaces: ${missingNs.join(', ')}`);
    if (extraNs.length) console.error(`✖ ${other}: extra namespaces not in en: ${extraNs.join(', ')}`);
    continue;
  }

  // Key parity per namespace
  for (const ns of enNamespaces) {
    const enKeys = new Set(Object.keys(bundles.en[ns]));
    const otherKeys = new Set(Object.keys(bundles[other][ns]));
    const missing = [...enKeys].filter((k) => !otherKeys.has(k));
    const extra = [...otherKeys].filter((k) => !enKeys.has(k));
    if (missing.length) {
      hadError = true;
      console.error(`✖ ${other}/${ns}.json missing keys (${missing.length}): ${missing.join(', ')}`);
    }
    if (extra.length) {
      hadError = true;
      console.error(`✖ ${other}/${ns}.json has extra keys not in en (${extra.length}): ${extra.join(', ')}`);
    }
  }
}

if (totalEn < 250) {
  hadError = true;
  console.error(`✖ English key count ${totalEn} is below the 250-key floor.`);
}

if (hadError) {
  console.error('\nParity check FAILED.');
  process.exit(1);
}
console.log('\nParity check OK ✔');
