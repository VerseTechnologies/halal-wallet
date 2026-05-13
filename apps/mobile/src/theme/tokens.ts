/**
 * Design tokens for Halal Wallet mobile.
 * Mirrors `tailwind.config.js` — keep them in sync.
 */

export const tokens = {
  color: {
    primary: '#0F766E',
    primaryDark: '#115E59',
    primaryLight: '#5EEAD4',
    accent: '#D4A017',
    accentDark: '#88660E',
    accentLight: '#F5DF8A',
    slate: '#334155',
    slateMuted: '#64748B',
    slateLight: '#94A3B8',
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    halal: '#16A34A',
    haram: '#DC2626',
    doubtful: '#D97706',
    halalSoft: '#DCFCE7',
    haramSoft: '#FEE2E2',
    doubtfulSoft: '#FED7AA',
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  shadow: {
    card: {
      shadowColor: '#0F172A',
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
      elevation: 2,
    },
  },
} as const;

export type ThemeTokens = typeof tokens;
