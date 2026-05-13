# Halal Wallet (zubbi)

Sharia-compliant personal finance app for Tunisian young workers. Web + mobile, with AI-driven halal/haram classification and receipt OCR.

## Stack

- **Monorepo:** pnpm workspaces
- **Backend:** NestJS + Prisma + PostgreSQL
- **Web:** Next.js 16 (App Router) + Tailwind v4 + shadcn/ui
- **Mobile:** Expo (React Native) + Expo Router + NativeWind
- **Auth:** Passport-JWT (access + refresh) + phone OTP
- **AI:** OVH AI Endpoints (Mixtral for text, Qwen2.5-VL for receipt OCR, bge-multilingual for embeddings)
- **Storage:** local filesystem in dev, S3/OVH Object Storage in prod (behind `StorageService`)
- **i18n:** react-i18next, trilingual EN / FR / AR with RTL

## Layout

```
apps/
  api/         NestJS backend
  web/         Next.js web app
  mobile/      Expo mobile app
packages/
  types/       Shared Zod schemas + TS types
  ai/          OVH AI client + halal classifier + OCR
  i18n/        Shared EN/FR/AR translations
docs/          Spec, deck, original Lovable build guide
```

## Quick start

```bash
# 1. Install deps
pnpm install

# 2. Copy env and fill in OVH_AI_API_KEY
cp .env.example .env
# Edit .env

# 3. Start Postgres
pnpm db:up

# 4. Migrate + seed
pnpm db:migrate
pnpm db:seed

# 5. Run everything
pnpm dev
```

## Scripts

| Command | What |
|---|---|
| `pnpm dev` | Run web + mobile + api in parallel |
| `pnpm dev:api` | Just the NestJS API |
| `pnpm dev:web` | Just the Next.js web app |
| `pnpm dev:mobile` | Just the Expo mobile app |
| `pnpm db:up` | Start Postgres in Docker |
| `pnpm db:migrate` | Run Prisma migrations |
| `pnpm db:seed` | Seed demo data |
| `pnpm db:studio` | Open Prisma Studio |
| `pnpm typecheck` | Typecheck all packages |
| `pnpm lint` | Lint all packages |
| `pnpm test` | Run all tests |

## Demo

Seeded user `demo@halalwallet.tn` / `Demo@2026` with 2 simulated accounts, 90 days of transactions (including planted haram items — bar charge + interest fees), 5 budgets, 3 savings goals, and Zakat near-due (nisab reached 11 lunar months ago).
