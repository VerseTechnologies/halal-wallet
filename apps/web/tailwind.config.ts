import type { Config } from 'tailwindcss';

/**
 * Tailwind v4 uses a CSS-first config (see globals.css).
 * This file is kept minimal to satisfy tooling and define content scanning.
 */
const config: Config = {
  content: [
    './src/app/**/*.{ts,tsx}',
    './src/components/**/*.{ts,tsx}',
    './src/lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
