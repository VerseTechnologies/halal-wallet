# Halal Wallet (zubbi) — Agent instructions

A Sharia-compliant personal finance app for Tunisian young workers. Web + mobile, AI-driven halal/haram classification and receipt OCR. The original product spec, pitch deck, and Lovable build guide live in `docs/`.

## Stack — do not deviate without permission

- **Monorepo:** pnpm workspaces. Workspace names use `@zubbi/*` (e.g. `@zubbi/api`, `@zubbi/web`, `@zubbi/types`).
- **Backend:** NestJS + Prisma + PostgreSQL. NOT Supabase, NOT Firebase. Prisma migrations are the source of truth for schema.
- **Web:** Next.js 16 (App Router) + Tailwind v4 + shadcn/ui + react-i18next.
- **Mobile:** Expo SDK 53 + Expo Router + NativeWind + react-i18next.
- **Auth:** Passport-JWT (access + refresh tokens) + phone OTP. No third-party auth provider in v1.
- **AI:** OVH AI Endpoints only (OpenAI-compatible). All AI calls go through `packages/ai`, invoked **server-side from NestJS only** — never from web or mobile clients. The OVH API key must never reach the browser or device.
- **Storage:** abstract `StorageService` interface. Dev driver = local filesystem under `./storage`. Production driver = S3-compatible (OVH Object Storage). Receipt files are stored by the API, paths only stored in DB.
- **i18n:** all UI strings go through `t()`. Three languages: en, fr, ar. Arabic must render RTL.

### React version policy

`apps/web` uses React 19 (Next.js 15+). `apps/mobile` uses React 18.3.1 (Expo SDK 53 requirement). Root `package.json` `pnpm.peerDependencyRules.allowedVersions` is set so packages depending on React 18.3.1 don't warn against the workspace's React 19.

## Conventions

- **DTOs:** every API request/response is validated via `class-validator` on the Nest side and via the matching Zod schema in `@zubbi/types` on the client side. Keep the two in sync — Zod is the canonical contract, class-validator mirrors it.
- **Money:** all monetary amounts are integers in **millimes** (1 DT = 1000 millimes) in the database and over the wire. Format to DT only at the UI layer. This avoids floating-point drift on Zakat math.
- **Dates:** store UTC ISO strings. Display in user's locale. Zakat uses **lunar (Hijri) days = 354** for haul countdown — never 365.
- **Halal status:** every Transaction row has `halalStatus` in `('halal' | 'haram' | 'doubtful')` plus a short `halalReason` and an `overriddenByUser` flag. Doubtful by default for anything the rules engine can't confidently classify — never haram by accident.
- **No client-side AI keys.** If you find yourself needing the OVH key in a Next.js route handler or an Expo screen, you're doing it wrong — move the call to a NestJS endpoint.
- **No bank integrations in v1.** Inputs are: manual entry + receipt OCR via camera/upload. The DB schema should still allow future bank-link via an `account.source` field (`'manual' | 'ocr' | 'bank_link'`).

## OVH AI Endpoints — operational notes

- **Base URL:** `https://oai.endpoints.kepler.ai.cloud.ovh.net` — NO `/v1` suffix. Provider code appends `/v1/chat/completions`, `/v1/embeddings`, `/v1/images/generations`. A `/v1` in the env var caused 404s in past projects.
- **Auth:** `Authorization: Bearer <OVH_AI_API_KEY>`. Key is a long JWT — never log it, never return it in API responses.
- **OpenAI-compatible** but with quirks:
  - SDXL image gen: only `model` + `prompt` (no `size`, no `n`). Returns base64 in `b64_json`. Loop for variants. Fixed 1024×1024 output.
  - For strict JSON output, pass `response_format: { type: 'json_schema', json_schema: {...}, strict: true }` — basic `json_object` mode lets the model omit required fields.
- **Default models:**
  - Text: `Mixtral-8x22B-Instruct-v0.1`
  - Vision (OCR): `Qwen2.5-VL-72B-Instruct` (probe at startup — fall back to `pixtral-12b` if unavailable)
  - Embeddings: `bge-multilingual-gemma2` (works for EN/FR/AR)
  - Images: `stable-diffusion-xl-base-v10` (not used in core flows — only for marketing assets if needed)

## Halal classification — priority order

The classifier in `packages/ai` runs these rules in order, returning the first match:

1. **Riba (interest):** description contains `interest`, `intérêt`, `intérêts`, `agios`, `frais de découvert`, `overdraft fee` → haram.
2. **Maysir (gambling):** merchant/desc contains `lottery`, `loterie`, `casino`, `paris sportifs`, `betting`, `gambling`, `1xbet` → haram.
3. **Alcohol:** merchant contains `bar`, `pub`, `brewery`, `wine`, `spirits`, `liquor`, `cave à vin` → haram.
4. **Pork:** merchant/desc contains `charcuterie`, `jambon`, `porc`, `pork`, `bacon` → haram.
5. **Conventional insurance (gharar):** description contains `assurance` (and merchant is not flagged Takaful) → doubtful.
6. **Known-halal merchant allowlist:** groceries, utilities, halal restaurants, transport, education, healthcare, mosques, charity → halal.
7. **LLM fallback:** for anything else, ask the OVH text model with strict JSON output to classify based on the merchant + description. The model's answer is used only if it returns one of the three statuses with a non-empty reason; otherwise → doubtful with reason "Unable to classify automatically".

User overrides win. Once `overriddenByUser = true`, the classifier never touches that row again, but does feed the override into future LLM context (one-shot example per user).

## Demo data

Seed script must plant: 2× 4-DT interest charges (haram demo), 1× 35-DT bar transaction (alcohol haram demo), and a few doubtful-by-default merchants (small unknown shops) so the demo can show every flag state. Zakat seed sets `nisabReachedAt = now - 11 lunar months` so the demo always shows Zakat coming due in roughly 1 month.

## Don't

- Don't add Supabase, Firebase, Auth0, Clerk, or any other BaaS. The user explicitly chose Postgres + NestJS.
- Don't put OVH keys in any `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` var.
- Don't use floating-point for money. Use integer millimes.
- Don't hardcode strings in UI. Everything goes through i18n.
- Don't bypass the halal classifier — every Transaction must have a status by the time it's persisted.
