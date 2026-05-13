/**
 * @zubbi/i18n
 *
 * Trilingual translation bundles for Halal Wallet — English, French, and Arabic.
 * Keys are flat, dot-namespaced strings within each namespace file. The set of
 * keys is identical across all locales. Values use i18next-style interpolation
 * ({{var}}) and plural suffixes (_one, _other).
 *
 * Money: always pass a pre-formatted "{{amount}}" string from the UI layer.
 * Do not hardcode currency formatting inside JSON values — the surrounding
 * locale or component is responsible for rendering DT / د.ت / دينار.
 */

import en_common from './en/common.json' with { type: 'json' };
import en_auth from './en/auth.json' with { type: 'json' };
import en_onboarding from './en/onboarding.json' with { type: 'json' };
import en_dashboard from './en/dashboard.json' with { type: 'json' };
import en_transactions from './en/transactions.json' with { type: 'json' };
import en_budgets from './en/budgets.json' with { type: 'json' };
import en_zakat from './en/zakat.json' with { type: 'json' };
import en_goals from './en/goals.json' with { type: 'json' };
import en_settings from './en/settings.json' with { type: 'json' };
import en_errors from './en/errors.json' with { type: 'json' };
import en_categories from './en/categories.json' with { type: 'json' };
import en_halal from './en/halal.json' with { type: 'json' };

import fr_common from './fr/common.json' with { type: 'json' };
import fr_auth from './fr/auth.json' with { type: 'json' };
import fr_onboarding from './fr/onboarding.json' with { type: 'json' };
import fr_dashboard from './fr/dashboard.json' with { type: 'json' };
import fr_transactions from './fr/transactions.json' with { type: 'json' };
import fr_budgets from './fr/budgets.json' with { type: 'json' };
import fr_zakat from './fr/zakat.json' with { type: 'json' };
import fr_goals from './fr/goals.json' with { type: 'json' };
import fr_settings from './fr/settings.json' with { type: 'json' };
import fr_errors from './fr/errors.json' with { type: 'json' };
import fr_categories from './fr/categories.json' with { type: 'json' };
import fr_halal from './fr/halal.json' with { type: 'json' };

import ar_common from './ar/common.json' with { type: 'json' };
import ar_auth from './ar/auth.json' with { type: 'json' };
import ar_onboarding from './ar/onboarding.json' with { type: 'json' };
import ar_dashboard from './ar/dashboard.json' with { type: 'json' };
import ar_transactions from './ar/transactions.json' with { type: 'json' };
import ar_budgets from './ar/budgets.json' with { type: 'json' };
import ar_zakat from './ar/zakat.json' with { type: 'json' };
import ar_goals from './ar/goals.json' with { type: 'json' };
import ar_settings from './ar/settings.json' with { type: 'json' };
import ar_errors from './ar/errors.json' with { type: 'json' };
import ar_categories from './ar/categories.json' with { type: 'json' };
import ar_halal from './ar/halal.json' with { type: 'json' };

export const supportedLocales = ['en', 'fr', 'ar'] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

export const namespaces = [
  'common',
  'auth',
  'onboarding',
  'dashboard',
  'transactions',
  'budgets',
  'zakat',
  'goals',
  'settings',
  'errors',
  'categories',
  'halal',
] as const;
export type Namespace = (typeof namespaces)[number];

export const defaultLocale: SupportedLocale = 'en';
export const defaultNamespace: Namespace = 'common';
export const fallbackLocale: SupportedLocale = 'en';

export const isRtl = (l: SupportedLocale): boolean => l === 'ar';
export const dir = (l: SupportedLocale): 'rtl' | 'ltr' => (isRtl(l) ? 'rtl' : 'ltr');

export const localeLabels: Record<SupportedLocale, string> = {
  en: 'English',
  fr: 'Français',
  ar: 'العربية',
};

export type ResourceBundle = Record<Namespace, Record<string, unknown>>;

export const resources: Record<SupportedLocale, ResourceBundle> = {
  en: {
    common: en_common,
    auth: en_auth,
    onboarding: en_onboarding,
    dashboard: en_dashboard,
    transactions: en_transactions,
    budgets: en_budgets,
    zakat: en_zakat,
    goals: en_goals,
    settings: en_settings,
    errors: en_errors,
    categories: en_categories,
    halal: en_halal,
  },
  fr: {
    common: fr_common,
    auth: fr_auth,
    onboarding: fr_onboarding,
    dashboard: fr_dashboard,
    transactions: fr_transactions,
    budgets: fr_budgets,
    zakat: fr_zakat,
    goals: fr_goals,
    settings: fr_settings,
    errors: fr_errors,
    categories: fr_categories,
    halal: fr_halal,
  },
  ar: {
    common: ar_common,
    auth: ar_auth,
    onboarding: ar_onboarding,
    dashboard: ar_dashboard,
    transactions: ar_transactions,
    budgets: ar_budgets,
    zakat: ar_zakat,
    goals: ar_goals,
    settings: ar_settings,
    errors: ar_errors,
    categories: ar_categories,
    halal: ar_halal,
  },
};
