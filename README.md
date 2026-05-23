<div align="center">

# Halal Wallet (zubbi)

**A Sharia-compliant personal finance app for Tunisian young workers.**

Web + mobile, with AI-driven halal/haram transaction classification, receipt OCR,
Zakat tracking on the lunar calendar, and a multilingual interface in EN / FR / AR.

[Stack](#stack) · [Quick start](#quick-start) · [Architecture](#architecture) ·
[AI features](#ai-features) · [Roadmap](#roadmap) · [License](#license)

</div>

---

## Why this exists

Conventional personal-finance apps are blind to Islamic finance principles. They
happily categorize a wine-bar charge as "Restaurants" and quietly accumulate
interest income that a practicing Muslim cannot keep. Halal Wallet's premise is
simple: **every transaction should be classified halal / haram / doubtful at
the moment it enters your wallet**, and Zakat should be tracked on the
lunar (Hijri) calendar the same way it has been for fourteen centuries.

The target user is a young Tunisian worker who already uses Wally, Bankin', or
the e-Dinar app to track spending but has no way to align that tracking with
their faith.

## Stack

- **Monorepo** — pnpm workspaces, packages namespaced under `@zubbi/*`
- **Backend** — [NestJS](https://nestjs.com) + [Prisma](https://www.prisma.io) + PostgreSQL
- **Web** — [Next.js 16](https://nextjs.org) (App Router) + [Tailwind v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) + [react-i18next](https://react.i18next.com)
- **Mobile** — [Expo SDK 53](https://expo.dev) + Expo Router + [NativeWind](https://www.nativewind.dev) + react-i18next
- **Auth** — Passport-JWT (access + refresh) + phone OTP. No third-party identity provider.
- **AI** — [OVH AI Endpoints](https://www.ovhcloud.com/en/public-cloud/ai-endpoints/) (OpenAI-compatible). All AI calls live in `packages/ai` and run **server-side only** from NestJS — the OVH API key never reaches the browser or device.
- **Storage** — abstract `StorageService`. Dev driver writes to `./storage` on disk; production driver writes to S3-compatible OVH Object Storage. Only file paths are persisted in Postgres.
- **i18n** — every UI string flows through `t()`. Three languages: English, French, Arabic. Arabic renders right-to-left.

### Money is integer millimes, end of story

All monetary amounts are stored and transmitted as **integer millimes**
(1 Tunisian Dinar = 1000 millimes). Formatting to "DT" happens at the UI layer
and nowhere else. This avoids the floating-point drift that would silently
corrupt Zakat calculations across hundreds of transactions.

### Dates are UTC ISO, Zakat uses lunar days

Transactions store UTC ISO strings and are displayed in the user's locale.
The Zakat **haul** countdown — the period of continuous nisab ownership that
triggers obligation — is calculated against **354 lunar days**, not 365.

## Quick start

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env and fill in OVH_AI_API_KEY
cp .env.example .env
# Edit .env — at minimum set OVH_AI_API_KEY and the two JWT secrets

# 3. Start Postgres in Docker
pnpm db:up

# 4. Migrate + seed demo data
pnpm db:migrate
pnpm db:seed

# 5. Run everything (api + web + mobile in parallel)
pnpm dev
```

| Command            | Description                                      |
| ------------------ | ------------------------------------------------ |
| `pnpm dev`         | Run web + mobile + api in parallel               |
| `pnpm dev:api`     | NestJS API only                                  |
| `pnpm dev:web`     | Next.js web app only                             |
| `pnpm dev:mobile`  | Expo mobile app only                             |
| `pnpm db:up`       | Start Postgres in Docker                         |
| `pnpm db:migrate`  | Run Prisma migrations                            |
| `pnpm db:seed`     | Seed demo data (see below)                       |
| `pnpm db:studio`   | Open Prisma Studio                               |
| `pnpm typecheck`   | Typecheck all packages                           |
| `pnpm lint`        | Lint all packages                                |
| `pnpm test`        | Run all unit + integration tests                 |

### Demo account

The seed script creates user `demo@halalwallet.tn` with password `Demo@2026`,
2 simulated accounts, 90 days of transactions, 5 budgets, 3 savings goals,
and a Zakat profile where nisab was reached 11 lunar months ago — so the demo
always shows Zakat coming due in roughly one month.

Planted demo transactions exercise every flag state:

- 2× 4-DT interest charges → **haram** (riba)
- 1× 35-DT bar transaction → **haram** (alcohol)
- A handful of small unknown shops → **doubtful** (LLM cannot confidently classify)

## Architecture

```
apps/
  api/         NestJS backend — auth, transactions, receipts, zakat, budgets, goals
  web/         Next.js web app — App Router, server components, shadcn/ui
  mobile/      Expo mobile app — Expo Router, NativeWind, camera-driven OCR
packages/
  types/       Shared Zod schemas + TypeScript types — canonical API contract
  ai/          OVH AI client + halal classifier + receipt OCR pipeline
  i18n/        Shared EN / FR / AR translation bundles
docs/          Original spec, pitch deck, build guide
deploy/ovh/    Single-VPS production deploy (cloud-init + docker compose + rsync)
```

DTO discipline: every request and response is validated with `class-validator`
on the Nest side and with the matching Zod schema in `@zubbi/types` on the
client. Zod is the canonical contract; the two are kept in sync.

## AI features

All AI runs on OVH AI Endpoints — an OpenAI-compatible inference service hosted
in the EU. The user's OVH key lives only on the API server. The web and mobile
apps never see it.

| Feature                          | Model                                  | Status     |
| -------------------------------- | -------------------------------------- | ---------- |
| **Halal/haram classification**   | `Mixtral-8x22B-Instruct-v0.1`          | ✅ shipped  |
| **Receipt OCR (vision)**         | `Qwen2.5-VL-72B-Instruct`              | ✅ shipped  |
| **Multilingual embeddings**      | `bge-multilingual-gemma2`              | ✅ shipped  |
| **Doubtful-transaction triage**  | `Mixtral-8x22B-Instruct-v0.1`          | ✅ shipped  |
| **Semantic transaction search**  | `bge-multilingual-gemma2` + pgvector   | 🚧 scaffold |
| **Budget-anomaly explanations**  | `Mixtral-8x22B-Instruct-v0.1`          | 🚧 scaffold |
| **Zakat-aware financial Q&A**    | `Mixtral-8x22B-Instruct-v0.1` + RAG    | 🗺️ roadmap |
| **Voice transaction entry (AR)** | OVH STT + classifier                   | 🗺️ roadmap |
| **Marketing asset generation**   | `stable-diffusion-xl-base-v10`         | dev-only   |

### Halal classifier — priority order

The classifier in `packages/ai` runs these rules in order, returning the first
match. The user always wins: once `overriddenByUser = true` on a row, the
classifier will never touch it again, but it does feed the override back as
one-shot context to the LLM for that user's future transactions.

1. **Riba (interest)** — `interest`, `intérêt`, `intérêts`, `agios`, `frais de découvert`, `overdraft fee` → **haram**
2. **Maysir (gambling)** — `lottery`, `loterie`, `casino`, `paris sportifs`, `betting`, `gambling`, `1xbet` → **haram**
3. **Alcohol** — `bar`, `pub`, `brewery`, `wine`, `spirits`, `liquor`, `cave à vin` → **haram**
4. **Pork** — `charcuterie`, `jambon`, `porc`, `pork`, `bacon` → **haram**
5. **Conventional insurance (gharar)** — `assurance` (not Takaful) → **doubtful**
6. **Known-halal merchant allowlist** — groceries, utilities, halal restaurants, transport, education, healthcare, mosques, charity → **halal**
7. **LLM fallback** — strict-JSON call to Mixtral; result accepted only if the
   model returns one of the three statuses with a non-empty reason. Otherwise
   the row is marked **doubtful** with reason "Unable to classify automatically".

Defaults to **doubtful** rather than **haram** whenever uncertain — the user
should never accidentally see haram-flagged transactions that were actually halal.

### OVH AI Endpoints — operational notes

- **Base URL** is `https://oai.endpoints.kepler.ai.cloud.ovh.net` — no trailing
  `/v1`. Provider code appends `/v1/chat/completions`, `/v1/embeddings`,
  `/v1/images/generations`. A `/v1` in the env var caused 404s in earlier work.
- **Auth** is `Authorization: Bearer <OVH_AI_API_KEY>`. The key is a long JWT.
  It is never logged and never returned in any API response.
- **JSON output** uses `response_format: { type: 'json_schema', json_schema: {...}, strict: true }`.
  Plain `json_object` mode lets the model omit required fields, so the classifier
  uses strict schemas.
- **Vision (OCR)** probes `Qwen2.5-VL-72B-Instruct` at startup and falls back
  to `pixtral-12b` if unavailable.
- **SDXL** for image generation only accepts `model` + `prompt` (no `size`,
  no `n`). Output is fixed 1024×1024, returned as base64 in `b64_json`.

## Security & privacy

- No bank integrations in v1 — inputs are manual entry and receipt OCR. The DB
  schema already allows `account.source ∈ { 'manual' | 'ocr' | 'bank_link' }`
  for future open-banking support.
- No third-party identity provider — auth is in-house Passport-JWT + phone OTP.
- No AI keys ever reach the browser or device. If you find yourself reaching
  for `NEXT_PUBLIC_OVH_*` or `EXPO_PUBLIC_OVH_*`, the call belongs on the API.
- Receipt files are stored by the API; only paths are persisted in Postgres.
- All `.env*` files are gitignored. The repo ships `.env.example` templates
  only.

## Roadmap

The current build is v1: classification, OCR, Zakat, multilingual UI. The
medium-term roadmap below is ambitious on purpose — every item below is a
direction we believe is reachable on the same foundation.

### 1 · Halal autonomous trading agent

> **Goal:** an opt-in agent inside the wallet that grows a slice of the user's
> balance by trading **only Sharia-compliant instruments**, on the user's behalf,
> within strict risk and ethical guardrails.

This is the headline post-v1 feature. The user assigns a portion of their
wallet — say 200 DT — to a "growth pocket". An agent based on the same OVH
LLM stack monitors a curated universe of halal assets and rebalances daily.

What "halal" means for the trading universe:

- **No riba** — no interest-bearing bonds, no conventional money-market funds,
  no margin trading.
- **No gharar (excessive uncertainty)** — no options, no futures, no leveraged
  derivatives, no short selling.
- **No haram revenue** — exclude companies whose primary revenue comes from
  alcohol, tobacco, pork, gambling, conventional banking/insurance, weapons,
  or adult entertainment. Use a screen equivalent to the AAOIFI / Dow Jones
  Islamic Market Index methodology.
- **Financial ratios** — companies must satisfy the standard Sharia financial
  screens: debt / market cap < 33%, interest-bearing securities / market cap
  < 33%, illiquid assets / total assets > 20%.
- **Purification** — any incidental impermissible income gets calculated and
  flagged for the user to donate, keeping the rest of the return halal.

Architecture sketch:

```
packages/ai/agents/trader/
  universe.ts       loads + caches the halal-screened ticker universe
  signals.ts        builds per-asset features (price action, news embeddings)
  llm-policy.ts     calls Mixtral with strict-JSON to propose a rebalance
  guardrails.ts     enforces position caps, drawdown stop, daily loss limit
  broker.ts         pluggable broker interface (paper-trade in v1)
  reporter.ts       writes plain-language "what I did and why" log for the user
```

Initial broker driver is a **paper-trading sandbox** — the agent makes
decisions, the wallet shows the simulated P&L, but no real orders ship.
That lets us validate the policy and guardrails for months before touching
real money, and it sidesteps the regulatory work of becoming an introducing
broker on day one.

### 2 · Bank integration

> **Goal:** auto-import transactions from Tunisian banks and from regional
> Islamic banks, so users stop having to enter receipts by hand.

Two paths in parallel:

- **Tunisia (open-finance API + scraping fallback).** The Tunisian central
  bank (BCT) is gradually opening up account-information APIs under the
  PSD2-inspired framework. Where APIs exist (Attijari, BIAT, UIB), we
  integrate directly via OAuth + AISP-style flows. Where they don't, we fall
  back to user-credentialed scrapers running server-side, the same model
  Wally and Bankin' use today.
- **GCC / regional Islamic banks (Tink / Plaid-style aggregator).** Outside
  Tunisia, we plan to integrate via a regional aggregator. Lean Technologies
  and Tarabut Gateway both cover the GCC, including Islamic banks like Al
  Rajhi and Kuwait Finance House.

Schema-wise the work is small — `account.source = 'bank_link'` already exists
in the Prisma schema. The new pieces are an OAuth callback flow, a periodic
sync worker, and a per-bank transaction normalizer that maps each bank's raw
ledger lines to our internal `Transaction` shape before the classifier runs.

### 3 · Becoming a halal-finance blockchain

> **Goal:** transform Halal Wallet from a centralized PFM app into a
> public, audited, Sharia-compliant ledger — a "halal blockchain" — where
> every transaction's halal classification, every Zakat distribution, and
> every trading decision is transparently verifiable.

This is the most ambitious item on the roadmap. The motivation is trust:
when an app tells you a transaction is haram, or that your Zakat went to
the right recipients, you currently have to trust the operator. A
blockchain-backed Halal Wallet can make those claims mathematically auditable.

**How it would actually be done.** The realistic path is not "build a chain
from scratch" — it is to layer Halal Wallet on top of an existing chain whose
properties already align with Islamic finance and to anchor the audit trail
there.

1. **Pick the base chain.** The right base is a low-fee, deterministic, PoS
   chain — Algorand, NEAR, or a Cosmos zone. Proof-of-stake matters because
   it avoids the energy-waste arguments around PoW and the gharar concerns
   around mining-reward speculation. Algorand specifically has been the
   subject of multiple AAOIFI-aligned fatwas and is already used by halal
   tokenization projects.
2. **Tokenize the dinar.** Issue a 1:1 fully-reserved **Sukuk-style stablecoin**
   — call it `hDT` — backed by Tunisian Dinar deposits held with a custodian
   bank operating on Mudarabah principles (profit-share, not interest).
   `hDT` is the unit of account inside the wallet. Crucially, the reserves
   never sit in an interest-bearing account; profit (if any) flows back to
   token holders as a share, not as interest.
3. **Move balances on-chain.** Each user gets a non-custodial wallet derived
   from their phone-OTP-bound account. Day-to-day balances are still shown in
   the app exactly as today; under the hood, they are `hDT` UTXOs / account
   balances on the base chain.
4. **Anchor classifications.** Every halal/haram/doubtful classification — and
   every user override — is hashed and the hash is committed to the base
   chain. The full classification record stays off-chain in our Postgres
   (for performance and privacy), but anyone can verify the record is the
   one we committed to at the time.
5. **Make Zakat verifiable.** Zakat distributions become on-chain transfers
   from the user's wallet to whitelisted, audited charitable smart contracts
   (mosques, vetted NGOs). The chain proves the donation happened; the
   contracts prove the funds reached an approved recipient.
6. **Open the trading agent's books.** Each rebalance the trading agent
   proposes is signed and committed on-chain *before* execution, with the
   model's reasoning embedded as IPFS-pinned metadata. Anyone — the user,
   a scholar, an auditor — can verify after the fact that the agent did what
   it said it would do.
7. **Sharia governance via a board, not a DAO vote.** Token-holder governance
   is not appropriate for religious rulings. The protocol delegates
   classification-rule changes and approved-recipient lists to a named
   Sharia Supervisory Board whose signing keys are themselves on-chain. The
   community can audit who signed what, but only the board can ratify
   changes to the rulebook.
8. **Smart contracts for Sharia-compliant lending.** Once `hDT` exists, we can
   add **Qard al-Hasan** (interest-free benevolent loans) and **Murabaha**
   (cost-plus financing) modules as smart contracts, replacing conventional
   credit cards for the population we serve.

What this gets you, concretely: a wallet whose every claim — "this charge was
haram", "your Zakat went to a real mosque", "the trading agent grew your
balance 4.2% halal" — is independently verifiable by anyone, forever.

What it does **not** get you: speed, simplicity, regulatory ease. The v1
build is centralized on purpose. The blockchain path is a deliberate v3+
direction once the product, the Sharia board, and the regulator
conversations are all in place.

## Status & scope

This is a school project that is being built like a real product. Decisions
that look over-engineered for an MVP (integer-millime money, lunar-day
Zakat math, strict-JSON LLM contracts, an abstract `StorageService`,
trilingual RTL from day one) are deliberate — they're the parts that would
be painful to retrofit and cheap to put in now.

The fictional roadmap items are clearly labeled. The shipped items are
runnable today from a clean clone with `pnpm install && pnpm dev`.

## License

This project is a private school assignment; no open-source license has been
granted yet. The code is published for review and grading purposes. Please
get in touch before reusing any of it in your own product.
