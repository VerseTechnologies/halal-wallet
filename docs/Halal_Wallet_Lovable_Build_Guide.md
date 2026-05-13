# Halal Wallet — Lovable Build Guide

A copy-paste sequence of prompts to build the full demo in Lovable in 4–6 hours of focused work. Each prompt is self-contained. Run them in order, review the result after each step, and refine before moving on.

---

## How to use this guide

1. Go to [lovable.dev](https://lovable.dev) and create a new project.
2. Paste **Prompt 1** and let Lovable generate the initial scaffold.
3. After each prompt, **review the preview** before moving on. If something is wrong, ask Lovable to fix it (use the refinement snippets at the end of each section) before continuing.
4. Lovable writes to a connected Supabase project automatically. Accept when prompted — you'll need it for auth and data.
5. After the build is complete, seed the demo data using **Prompt 12 (Seed Data)** so the demo is impressive from the first click.

> Tip: keep this guide open in a side tab. Prompts get long; copying the entire block at once is faster than retyping.

---

## Prompt 1 — Project scaffold and design system

```
Create a personal finance app called "Halal Wallet" for Tunisian young workers (ages 22–32). It is a Sharia-compliant budget tracker.

Design system:
- Brand color: deep teal #0F766E (primary), warm gold #D4A017 (accent), slate gray #334155 (text), off-white #F8FAFC (background).
- Typography: Inter for Latin text, Cairo for Arabic. Both Google Fonts.
- Modern, calm, trustworthy fintech aesthetic. Rounded-2xl cards, soft shadows, generous whitespace.
- Mobile-first responsive layout. Bottom navigation on mobile (Home, Transactions, Budgets, Zakat, More). Sidebar on desktop.

Pages I will need:
- /landing — public landing page
- /signup, /login, /verify-otp — auth flows
- /onboarding — multi-step onboarding wizard
- /dashboard — main home
- /transactions — list with filters and search
- /budgets — monthly budgets
- /zakat — Zakat calculator
- /goals — savings goals
- /settings — language, profile, security

Build the landing page first with a hero ("Manage your money the halal way"), three feature highlights (Halal/Haram Flagging, Zakat Calculator, Riba-Free Savings Goals), a screenshot mockup placeholder, and a CTA "Get started — it's free". Include a top nav with logo and "Login" / "Sign up" buttons, and a footer with EN / FR / AR language switcher (just the buttons, real switching comes later).

Use Tailwind. Use shadcn/ui components. Keep code clean and modular.
```

**Refinement after Prompt 1:**
- "Tighten the hero — make the headline larger and reduce the subheading to one short line."
- "The feature cards should each have an icon (use lucide-react). Use Wallet, Calculator, and Target icons."

---

## Prompt 2 — Authentication (email + phone)

```
Add full authentication using Supabase Auth.

Sign-up flow:
- /signup form: full name, email, phone number (Tunisia format +216 XX XXX XXX with country code prefilled), password, confirm password, "I agree to terms" checkbox.
- On submit, create the Supabase user and send a 6-digit OTP to the phone number (use Supabase phone auth).
- Redirect to /verify-otp with the phone number in state.
- /verify-otp: 6 input boxes for the code, "Resend code" link with a 60-second countdown, "Verify" button.
- After successful verification, redirect to /onboarding.

Login flow:
- /login form: email or phone + password. Toggle between email and phone input.
- On success, redirect to /dashboard if onboarding is complete, otherwise /onboarding.

Auth state:
- Persist session in Supabase. All routes except /landing, /login, /signup, /verify-otp must require an authenticated user; redirect to /login if not.

Add a logout button in /settings.
```

**Refinement:**
- "On the OTP screen, autofocus the first box and auto-advance to the next box on input."
- "Show a friendly error toast (use sonner) on auth failure with a clear message in the user's language."

---

## Prompt 3 — Onboarding wizard

```
Build /onboarding as a 4-step wizard with a progress bar at the top.

Step 1 — Language: large EN / FR / العربية buttons. Selecting Arabic switches the layout to RTL immediately.

Step 2 — About you: monthly income range (radio: <1000 DT, 1000–2000 DT, 2000–4000 DT, >4000 DT), employment type (Salaried, Freelance, Both), age range (18–24, 25–32, 33–40, 40+).

Step 3 — Goals: multi-select chips of common goals: "Save for an apartment", "Save for marriage", "Hajj / Umrah", "Emergency fund", "Pay Zakat properly", "Stop overspending".

Step 4 — Religious preference: a single question "How strictly do you want Halal Wallet to flag transactions?" with three options: "Strict — flag anything doubtful", "Balanced — flag clearly haram only", "Track only — no flagging".

Save all answers to a 'profiles' table in Supabase keyed by user id. After step 4, redirect to /dashboard.

Each step has Back / Next buttons. Allow skipping steps 2–3 but not step 1.
```

---

## Prompt 4 — Bank-link simulation

```
Add a "Connect a bank account" flow accessible from the dashboard and from /settings.

Show a modal listing major Tunisian banks as clickable cards with logos placeholder: BIAT, Attijari Bank, BNA, Banque de Tunisie, Zitouna Bank, Al Baraka Bank, UBCI, Amen Bank.

When the user clicks a bank:
1. Show a fake "Connecting..." spinner for 2 seconds.
2. Show a fake credential form (username + password) — no real connection, just for demo realism.
3. On submit, show "Securely linking your account..." for 2 more seconds.
4. Generate a simulated account: random account number ending in 4 digits, current balance between 800 and 4500 DT, and 30 simulated transactions for the past 60 days.
5. Save the account to a 'bank_accounts' table and the transactions to a 'transactions' table in Supabase.
6. Close the modal and show a success toast: "Connected to [Bank Name]".

Transactions should look realistic — mix of: groceries (Carrefour, Monoprix, Magasin Général), restaurants (local Tunisian names), transport (Bolt, taxi, fuel), utilities (STEG, SONEDE, Topnet), salary inflows on the 28th of each month, occasional cash withdrawals at ATMs, one or two interest charges from the bank, and one online subscription (Netflix or similar).

Each transaction has: id, account_id, date, merchant, description, amount (negative for spend, positive for income), category, halal_status (auto-set: see Prompt 5).
```

**Refinement:**
- "Add a 'Disconnect' option per linked account in /settings."
- "Allow connecting more than one bank — show a list of linked accounts on the dashboard with the total balance."

---

## Prompt 5 — Halal/Haram classification engine

```
Implement an automatic halal classification system for every transaction.

Create a Supabase Edge Function called 'classify-transaction' that takes a transaction (merchant + description + category + amount) and returns one of three statuses: 'halal', 'haram', 'doubtful', plus a short reason string.

Classification rules (in priority order):
1. If the description includes any of: "interest", "intérêt", "agios", "frais de découvert", "overdraft fee" → haram, reason "Riba (interest charge)".
2. If the merchant or description includes: lottery, casino, paris sportifs, betting, gambling → haram, reason "Gambling (maysir)".
3. If the merchant includes alcohol-flagged keywords: bar, brewery, wine, spirits, liquor, "cave à vin" → haram, reason "Alcohol".
4. If the merchant includes pork-flagged keywords: charcuterie, jambon, porc → haram, reason "Pork".
5. If the description includes "assurance" (conventional insurance) → doubtful, reason "Conventional insurance — gharar concern".
6. If the merchant is in the known-halal allowlist (groceries, halal restaurants, utilities, transport, education, healthcare, mosques, charity) → halal.
7. Otherwise → doubtful, reason "Unable to classify automatically".

Apply this classifier:
- Automatically when transactions are imported.
- Manually via a "Re-classify all" button in /settings.

In the transactions list, show a colored badge next to each transaction: green "Halal", red "Haram", yellow "Doubtful". Tapping the badge opens a small popover with the reason and a "Re-classify" action that lets the user override (halal / haram / doubtful) — save the override to the transaction row.

Respect the user's onboarding preference: if "Track only" is selected, hide the badges entirely.
```

---

## Prompt 6 — Transactions page

```
Build /transactions as a full transaction history view.

Layout:
- Top bar: search input (by merchant or description), date-range picker, category filter (multi-select), halal-status filter (Halal / Haram / Doubtful), amount range filter.
- Below: a list of transactions grouped by date (Today, Yesterday, "Monday May 4", etc.), most recent first.
- Each row: merchant icon (lucide), merchant name + category, amount in DT (red if spend, green if income), halal-status badge.
- Tapping a row opens a detail sheet: full description, account, date/time, halal status with reason and re-classify option, "Add a note" field.

Pagination: infinite scroll, 50 transactions at a time.

Empty state: friendly illustration + "Connect a bank to see your transactions" CTA.

Manual entry: a floating "+" button opens a sheet to log a cash transaction (merchant, category, amount, date). Save to the same 'transactions' table with account_id = 'cash'.
```

---

## Prompt 7 — Budgets and alerts

```
Build /budgets.

Layout:
- Header: month selector (default current month) and "Total budget vs. actual" progress bar.
- Below: list of budget categories. Each has: category name, icon, monthly limit, amount spent so far, progress bar (green <50%, yellow 50–80%, orange 80–100%, red >100%), days remaining in the month.
- "Add category" button at the bottom that lets the user pick a category and set a DT limit.

Defaults: when a user opens this page for the first time, suggest budgets based on the average of the last 3 months of spending per category. Show a "Use suggested budgets" button.

Alerts:
- When a category reaches 80%: show a yellow toast "You've used 80% of your [category] budget this month."
- At 100%: red toast "You've hit your [category] budget. [X] days left in the month."
- Save alert preferences in /settings (toggle: in-app, email, push).

Carry-over: a per-category toggle "Roll unused budget into savings". If on, at month-end the unused amount is added to a default savings goal.

Save all budgets to a 'budgets' table keyed by user_id, category, month.
```

---

## Prompt 8 — Zakat calculator

```
Build /zakat — the most distinctive feature of the app.

Layout has two main sections.

Section 1 — Eligible wealth:
- Pull the latest balance of every connected bank account and any savings goal that is in cash form. Sum them.
- Add inputs for: gold owned (grams), silver owned (grams), cash on hand (DT), business inventory (DT), receivables expected to be paid (DT). Each saves to a 'zakat_assets' table.
- Subtract: short-term debts owed by the user (a deductibles input).
- Show "Net Zakatable Wealth" in big bold DT.

Section 2 — Nisab and Haul:
- Use a current gold-price API (or a hardcoded fallback of 240 DT/gram for the demo). Compute nisab = 85g of gold equivalent.
- Show "Nisab today: [X] DT" and indicate whether the user is above or below it.
- If above nisab, ask the user "When did you first reach nisab?" with a date picker (default: 1 year ago). Save to profile.
- Show a circular progress ring counting down the lunar year (354 days) to the next Zakat-due date.
- When haul is complete: show big banner "Your Zakat is due. Pay now."

Section 3 — Zakat amount:
- Show 2.5% of net zakatable wealth = "Zakat owed: [X] DT" with a breakdown card per asset class.
- "Mark Zakat as paid" button — saves the payment to a 'zakat_history' table with date and amount.
- "Donate to a verified charity" button — links out to placeholder URLs for Tunisian Red Crescent and a local zakat fund.

Section 4 — History:
- A simple year-by-year list of paid Zakat amounts.

Use a clean, reverent design — gold accent for the hero number, calm typography, no playful animations. This screen is sacred to the user.
```

---

## Prompt 9 — Riba-free savings goals

```
Build /goals.

Layout:
- Header: total saved across all goals + "New goal" button.
- Grid of goal cards, each showing: goal name, target amount, current amount, progress ring, ETA at current rate.
- Tapping a card opens a detail screen: full progress chart, recent contributions, "Add contribution" and "Edit goal" actions.

New goal flow:
- Templates: "Apartment down payment", "Wedding", "Hajj / Umrah", "Emergency fund", "Education", "Custom".
- Inputs: name, target amount (DT), target date, monthly contribution.
- A clear note at the bottom: "Halal Wallet recommends Sharia-compliant savings products from Zitouna Bank or Al Baraka Bank. We never recommend interest-bearing accounts."

Round-up feature:
- A toggle in /settings: "Round up every transaction to the nearest dinar and save the difference."
- When on, every spend transaction generates a small contribution to the user's chosen default goal.

Save goals to a 'savings_goals' table and contributions to a 'goal_contributions' table.
```

---

## Prompt 10 — Dashboard and Financial Health Score

```
Build /dashboard as the home screen after login.

Top section — greeting + score:
- "Marhaba, [first name]" with a small flag emoji or avatar.
- Big circular Financial Health Score (0–100) with a colored ring (red <40, yellow 40–70, green 70+).
- Below the ring, four small stat chips showing each component's contribution:
  - Budget discipline (30%)
  - Halal compliance (30%)
  - Savings rate (25%)
  - Zakat readiness (15%)
- "How is this calculated?" tooltip.

Score formula (compute in a Supabase Edge Function 'compute-health-score'):
- Budget discipline = % of categories where spend ≤ budget this month.
- Halal compliance = % of spend (in DT) classified as halal this month.
- Savings rate = (total contributed to goals + budget rolled over) / total income this month, capped at 30%.
- Zakat readiness = 100 if Zakat is paid for current haul, else linear from 0–100 based on % of haul elapsed.

Middle section — quick stats:
- This month's income.
- This month's spend.
- Net (income - spend).
- Halal vs. doubtful vs. haram pie chart (use recharts).
- Spend-by-category bar chart (top 5 categories).

Bottom section — what's next:
- One personalized tip card. Examples: "You've been over your Food budget for 2 weeks — want to raise the limit?" / "Your apartment goal is on track for May 2027." / "You'll owe approximately 240 DT in Zakat in 47 days — start setting it aside."

Refresh score on dashboard mount.
```

---

## Prompt 11 — Trilingual EN / FR / AR with RTL

```
Add full internationalization.

Use react-i18next. Create three translation files: en.json, fr.json, ar.json. Translate every label, button, error message, and toast in the app.

Language switcher:
- In /settings, a segmented control: English / Français / العربية.
- Also accessible from the onboarding step 1 and from the landing page footer.

When Arabic is selected:
- Set <html dir="rtl"> dynamically.
- Mirror all flex layouts.
- Use the Cairo font for Arabic text (already loaded in Prompt 1).
- Format DT amounts with Arabic numerals (٠١٢٣٤٥٦٧٨٩) when in Arabic mode (provide a toggle in settings: "Use Arabic numerals").
- Date formatting: use Hijri calendar option in Arabic mode (and on the Zakat page always).

For now, machine-translate French and Arabic from the English copy. We can polish later. Make sure no string is hardcoded — every visible string goes through t().
```

**Refinement:**
- "Test the RTL layout on every screen and fix any element that doesn't mirror cleanly (icons, progress bars, charts)."
- "On the Zakat screen, when Arabic is selected, also show the Hijri date prominently."

---

## Prompt 12 — Seed demo data

```
Create a "Demo mode" toggle in /settings (visible only in development) and a one-click "Seed demo data" button in the same place.

When clicked:
- Wipe existing transactions, budgets, goals, and Zakat data for the current user.
- Create 2 linked bank accounts: a BIAT current account (balance 2,840 DT) and a Zitouna savings account (balance 5,200 DT).
- Generate 90 days of realistic transactions on the BIAT account: monthly salary of 2,200 DT on the 28th of each of the last 3 months, weekly grocery runs (Carrefour 80–140 DT), 3–4 restaurant visits per week, weekly fuel, monthly STEG and SONEDE bills, 1–2 Bolt rides per week, a Topnet bill, one Netflix subscription, two interest charges of 4 DT each (so we can demo the haram flag), one bar transaction of 35 DT (so we can demo alcohol haram), occasional cash withdrawals.
- Set 5 budgets: Food (400 DT), Transport (200 DT), Restaurants (250 DT), Utilities (180 DT), Entertainment (100 DT).
- Create 3 savings goals: Apartment Down Payment (target 25,000 DT, current 5,200 DT), Hajj (target 12,000 DT, current 800 DT), Emergency Fund (target 6,000 DT, current 2,100 DT).
- Set Zakat first-reached-nisab date to 11 lunar months ago, so the demo shows Zakat coming due in 1 month.
- Run the halal classifier over all transactions.
- Recompute the financial health score.

Show a success toast: "Demo data ready."
```

---

## Demo script (for the 20-minute presentation)

After Prompt 12 runs, the demo flow is:

1. **Open the landing page** — hero, three feature cards, language switcher.
2. **Sign up** with phone + OTP (use a real test phone or the dev OTP bypass in Supabase).
3. **Run onboarding** — pick Arabic to show RTL working live (then switch back to English for the rest of the demo if comfortable).
4. **Land on the dashboard** — Financial Health Score is the first thing they see. Walk through the four components.
5. **Open Transactions** — show the halal/haram badges. Tap a haram one (the bar charge or the interest fee) and show the explanation.
6. **Open Budgets** — show the 80% alert in action by editing a budget down to trigger it live.
7. **Open Zakat** — the killer screen. Show nisab, haul countdown, the breakdown, and "Mark as paid".
8. **Open Goals** — show the apartment-down-payment progress and the Hajj goal. Toggle round-up to show contributions appearing.
9. **Switch language to Arabic** mid-demo to demonstrate trilingual + RTL.
10. **Close on the slide deck** — scalability roadmap and ask for questions.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Auth OTP not arriving in dev | In Supabase dashboard, enable test phone numbers and use the dev bypass code. |
| RTL breaks a chart | Wrap the chart in `<div dir="ltr">` — recharts is RTL-blind. |
| Halal classifier returns 'doubtful' for everything | Check that Edge Function reads merchant/description correctly; test with a fixture. |
| Zakat haul countdown is wrong | Confirm you're using lunar (Hijri) days = 354, not Gregorian 365. |
| Trilingual JSON is missing keys | Add the missing keys to all three files at once; use a key-comparison script. |

---

## What to do after the build

1. Test every flow end-to-end with the seed data.
2. Take 8–10 screenshots for the slide deck (landing, dashboard, transactions, budgets, Zakat, goals, RTL, settings).
3. Record a 60-second backup demo video in case live demo fails.
4. Share the Lovable URL with your professor 24 hours before the presentation.
