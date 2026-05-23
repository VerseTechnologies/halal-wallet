/**
 * @zubbi/types — canonical Zod schemas + inferred TS types.
 * Money is always integer millimes (1 DT = 1000 millimes).
 * Dates are ISO 8601 strings. UUIDs are strings.
 */
import { z } from 'zod';

// ─────────────────────────────────────────────────────────────────────────────
// Primitives
// ─────────────────────────────────────────────────────────────────────────────

export const Uuid = z.string().uuid();
export const Iso = z.string().datetime({ offset: true });
export const Millimes = z.number().int().min(-1_000_000_000_000).max(1_000_000_000_000);
export const PositiveMillimes = z.number().int().nonnegative();
export const Locale = z.enum(['en', 'fr', 'ar']);
export type Locale = z.infer<typeof Locale>;

export const HalalStatus = z.enum(['halal', 'haram', 'doubtful']);
export type HalalStatus = z.infer<typeof HalalStatus>;

export const TransactionType = z.enum(['spend', 'income']);
export type TransactionType = z.infer<typeof TransactionType>;

export const TransactionSource = z.enum(['manual', 'ocr', 'bank_link', 'seed']);
export type TransactionSource = z.infer<typeof TransactionSource>;

export const AccountSource = z.enum(['manual', 'ocr', 'bank_link']);
export type AccountSource = z.infer<typeof AccountSource>;

export const Category = z.enum([
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'education',
  'family',
  'charity',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'fees',
  'salary',
  'gift',
  'other',
]);
export type Category = z.infer<typeof Category>;

export const ClassificationStrictness = z.enum(['strict', 'balanced', 'track_only']);
export type ClassificationStrictness = z.infer<typeof ClassificationStrictness>;

export const EmploymentType = z.enum(['salaried', 'freelance', 'both', 'unspecified']);
export const MonthlyIncomeRange = z.enum([
  'lt_1000',
  '1000_2000',
  '2000_4000',
  'gt_4000',
  'unspecified',
]);
export const AgeRange = z.enum(['18_24', '25_32', '33_40', '40_plus', 'unspecified']);

export const SavingsGoalTemplate = z.enum([
  'apartment',
  'wedding',
  'hajj_umrah',
  'emergency',
  'education',
  'custom',
]);
export type SavingsGoalTemplate = z.infer<typeof SavingsGoalTemplate>;

export const ZakatAssetType = z.enum([
  'cash',
  'gold_grams',
  'silver_grams',
  'inventory',
  'receivables',
  'deductible',
]);
export type ZakatAssetType = z.infer<typeof ZakatAssetType>;

// ─────────────────────────────────────────────────────────────────────────────
// Auth + User
// ─────────────────────────────────────────────────────────────────────────────

export const TunisianPhone = z
  .string()
  .regex(/^\+216\d{8}$/, 'Phone must be Tunisian format +216XXXXXXXX');

export const SignupRequest = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: TunisianPhone,
  password: z.string().min(8).max(200),
  locale: Locale.default('en'),
});
export type SignupRequest = z.infer<typeof SignupRequest>;

export const LoginRequest = z.object({
  identifier: z.union([z.string().email(), TunisianPhone]),
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

export const RequestOtpRequest = z.object({ phone: TunisianPhone });
export type RequestOtpRequest = z.infer<typeof RequestOtpRequest>;

export const VerifyOtpRequest = z.object({
  phone: TunisianPhone,
  code: z.string().regex(/^\d{6}$/),
});
export type VerifyOtpRequest = z.infer<typeof VerifyOtpRequest>;

export const RefreshTokenRequest = z.object({ refreshToken: z.string().min(20) });

export const AuthTokens = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  accessExpiresIn: z.number().int().positive(),
});
export type AuthTokens = z.infer<typeof AuthTokens>;

export const User = z.object({
  id: Uuid,
  email: z.string().email(),
  phone: TunisianPhone,
  emailVerified: z.boolean(),
  phoneVerified: z.boolean(),
  createdAt: Iso,
});
export type User = z.infer<typeof User>;

export const Profile = z.object({
  userId: Uuid,
  fullName: z.string(),
  locale: Locale,
  classificationStrictness: ClassificationStrictness,
  monthlyIncomeRange: MonthlyIncomeRange,
  employmentType: EmploymentType,
  ageRange: AgeRange,
  goals: z.array(z.string()),
  roundUpEnabled: z.boolean(),
  defaultRoundUpGoalId: Uuid.nullable(),
  onboardingComplete: z.boolean(),
  updatedAt: Iso,
});
export type Profile = z.infer<typeof Profile>;

export const UpdateProfileRequest = Profile.partial().omit({ userId: true, updatedAt: true });

// ─────────────────────────────────────────────────────────────────────────────
// Accounts
// ─────────────────────────────────────────────────────────────────────────────

export const Account = z.object({
  id: Uuid,
  userId: Uuid,
  name: z.string().min(1).max(100),
  source: AccountSource,
  bankName: z.string().nullable(),
  last4: z.string().nullable(),
  currency: z.literal('TND'),
  openingBalanceMillimes: Millimes,
  currentBalanceMillimes: Millimes,
  createdAt: Iso,
});
export type Account = z.infer<typeof Account>;

export const CreateAccountRequest = z.object({
  name: z.string().min(1).max(100),
  source: AccountSource.default('manual'),
  bankName: z.string().nullable().optional(),
  openingBalanceMillimes: Millimes.default(0),
});

// ─────────────────────────────────────────────────────────────────────────────
// Transactions
// ─────────────────────────────────────────────────────────────────────────────

export const Transaction = z.object({
  id: Uuid,
  userId: Uuid,
  accountId: Uuid.nullable(),
  date: Iso,
  merchant: z.string().min(1).max(200),
  description: z.string().max(500).default(''),
  amountMillimes: Millimes,
  type: TransactionType,
  category: Category,
  halalStatus: HalalStatus,
  halalReason: z.string().max(500),
  classificationOverridden: z.boolean(),
  source: TransactionSource,
  receiptId: Uuid.nullable(),
  notes: z.string().max(1000).nullable(),
  createdAt: Iso,
});
export type Transaction = z.infer<typeof Transaction>;

export const CreateTransactionRequest = z.object({
  accountId: Uuid.nullable().optional(),
  date: Iso,
  merchant: z.string().min(1).max(200),
  description: z.string().max(500).default(''),
  amountMillimes: Millimes,
  type: TransactionType,
  category: Category.default('other'),
  source: TransactionSource.default('manual'),
  receiptId: Uuid.nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});
export type CreateTransactionRequest = z.infer<typeof CreateTransactionRequest>;

export const UpdateTransactionRequest = CreateTransactionRequest.partial();

export const ClassifyOverrideRequest = z.object({
  status: HalalStatus,
  reason: z.string().min(1).max(500).optional(),
});

export const TransactionFilterQuery = z.object({
  search: z.string().optional(),
  from: Iso.optional(),
  to: Iso.optional(),
  category: z.array(Category).optional(),
  halalStatus: z.array(HalalStatus).optional(),
  type: TransactionType.optional(),
  accountId: Uuid.optional(),
  minMillimes: Millimes.optional(),
  maxMillimes: Millimes.optional(),
  limit: z.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});
export type TransactionFilterQuery = z.infer<typeof TransactionFilterQuery>;

// ─────────────────────────────────────────────────────────────────────────────
// Receipts + OCR
// ─────────────────────────────────────────────────────────────────────────────

export const OcrLineItem = z.object({
  name: z.string(),
  qty: z.number().nonnegative().optional(),
  unitPriceMillimes: Millimes.optional(),
  totalMillimes: Millimes,
});
export type OcrLineItem = z.infer<typeof OcrLineItem>;

export const ReceiptOcrResult = z.object({
  merchant: z.string(),
  date: Iso.nullable(),
  totalMillimes: Millimes,
  currency: z.string().default('TND'),
  category: Category.nullable().optional(),
  lineItems: z.array(OcrLineItem).default([]),
  rawText: z.string().default(''),
  confidence: z.number().min(0).max(1).default(0.5),
});
export type ReceiptOcrResult = z.infer<typeof ReceiptOcrResult>;

export const Receipt = z.object({
  id: Uuid,
  userId: Uuid,
  storagePath: z.string(),
  publicUrl: z.string().nullable(),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  ocrStatus: z.enum(['pending', 'processing', 'done', 'failed']),
  ocr: ReceiptOcrResult.nullable(),
  ocrError: z.string().nullable(),
  createdAt: Iso,
});
export type Receipt = z.infer<typeof Receipt>;

// ─────────────────────────────────────────────────────────────────────────────
// Halal classification
// ─────────────────────────────────────────────────────────────────────────────

export const ClassifyInput = z.object({
  merchant: z.string().min(1),
  description: z.string().default(''),
  category: Category.optional(),
  amountMillimes: Millimes.optional(),
  locale: Locale.default('en'),
  strictness: ClassificationStrictness.default('balanced'),
  /**
   * Optional receipt line items (e.g. from OCR). When provided, the alcohol
   * and pork rules also scan each item name and take priority over the
   * merchant allowlist — so a Carrefour receipt containing "Heineken" is
   * classified haram instead of halal.
   */
  lineItems: z.array(z.string()).optional(),
});
export type ClassifyInput = z.infer<typeof ClassifyInput>;

export const ClassifyResult = z.object({
  status: HalalStatus,
  reason: z.string().min(1),
  ruleId: z.string(),
  confidence: z.number().min(0).max(1),
});
export type ClassifyResult = z.infer<typeof ClassifyResult>;

// ─────────────────────────────────────────────────────────────────────────────
// Budgets
// ─────────────────────────────────────────────────────────────────────────────

export const MonthKey = z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM');

export const Budget = z.object({
  userId: Uuid,
  category: Category,
  month: MonthKey,
  limitMillimes: PositiveMillimes,
  spentMillimes: PositiveMillimes,
  rolloverEnabled: z.boolean(),
});
export type Budget = z.infer<typeof Budget>;

export const UpsertBudgetRequest = z.object({
  category: Category,
  month: MonthKey,
  limitMillimes: PositiveMillimes,
  rolloverEnabled: z.boolean().default(false),
});

// ─────────────────────────────────────────────────────────────────────────────
// Savings goals
// ─────────────────────────────────────────────────────────────────────────────

export const SavingsGoal = z.object({
  id: Uuid,
  userId: Uuid,
  name: z.string().min(1).max(120),
  template: SavingsGoalTemplate,
  targetMillimes: PositiveMillimes,
  currentMillimes: PositiveMillimes,
  targetDate: Iso.nullable(),
  monthlyContributionMillimes: PositiveMillimes,
  isDefaultRoundUp: z.boolean(),
  createdAt: Iso,
});
export type SavingsGoal = z.infer<typeof SavingsGoal>;

export const CreateGoalRequest = z.object({
  name: z.string().min(1).max(120),
  template: SavingsGoalTemplate.default('custom'),
  targetMillimes: PositiveMillimes,
  targetDate: Iso.nullable().optional(),
  monthlyContributionMillimes: PositiveMillimes.default(0),
});

export const GoalContribution = z.object({
  id: Uuid,
  goalId: Uuid,
  userId: Uuid,
  amountMillimes: PositiveMillimes,
  source: z.enum(['manual', 'round_up', 'rollover']),
  transactionId: Uuid.nullable(),
  date: Iso,
});
export type GoalContribution = z.infer<typeof GoalContribution>;

export const AddContributionRequest = z.object({
  amountMillimes: PositiveMillimes,
  source: z.enum(['manual', 'round_up', 'rollover']).default('manual'),
  transactionId: Uuid.optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Zakat
// ─────────────────────────────────────────────────────────────────────────────

export const ZakatAsset = z.object({
  id: Uuid,
  userId: Uuid,
  type: ZakatAssetType,
  valueMillimes: Millimes,
  units: z.number().nonnegative().nullable(),
  note: z.string().nullable(),
  updatedAt: Iso,
});
export type ZakatAsset = z.infer<typeof ZakatAsset>;

export const UpsertZakatAssetRequest = z.object({
  type: ZakatAssetType,
  valueMillimes: Millimes.optional(),
  units: z.number().nonnegative().nullable().optional(),
  note: z.string().nullable().optional(),
});

export const ZakatState = z.object({
  userId: Uuid,
  nisabReachedAt: Iso.nullable(),
  goldPriceMillimesPerGram: PositiveMillimes,
  silverPriceMillimesPerGram: PositiveMillimes,
  nisabMillimes: PositiveMillimes,
  haulDays: z.number().int().positive(),
  haulDaysElapsed: z.number().int().nonnegative(),
  haulComplete: z.boolean(),
  nextDueAt: Iso.nullable(),
  netZakatableMillimes: PositiveMillimes,
  zakatDueMillimes: PositiveMillimes,
  breakdown: z.array(
    z.object({
      type: ZakatAssetType,
      valueMillimes: Millimes,
      // Integer percent (0..100); rows sum to exactly 100.
      sharePct: z.number().int().min(0).max(100),
    }),
  ),
});
export type ZakatState = z.infer<typeof ZakatState>;

export const ZakatPayment = z.object({
  id: Uuid,
  userId: Uuid,
  amountMillimes: PositiveMillimes,
  paidAt: Iso,
  recipientNote: z.string().nullable(),
});

export const MarkZakatPaidRequest = z.object({
  amountMillimes: PositiveMillimes,
  paidAt: Iso.optional(),
  recipientNote: z.string().nullable().optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Financial Health Score
// ─────────────────────────────────────────────────────────────────────────────

export const HealthScoreComponent = z.object({
  key: z.enum(['budget_discipline', 'halal_compliance', 'savings_rate', 'zakat_readiness']),
  weight: z.number(),
  value: z.number().min(0).max(100),
  rationale: z.string(),
});

export const HealthScore = z.object({
  userId: Uuid,
  asOf: Iso,
  total: z.number().min(0).max(100),
  components: z.array(HealthScoreComponent),
  tip: z.string(),
});
export type HealthScore = z.infer<typeof HealthScore>;

// ─────────────────────────────────────────────────────────────────────────────
// API error shape
// ─────────────────────────────────────────────────────────────────────────────

export const ApiError = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof ApiError>;

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

export const MILLIMES_PER_DT = 1000;
export const HAUL_DAYS = 354; // lunar year (Hijri)
export const NISAB_GOLD_GRAMS = 85;
export const ZAKAT_RATE = 0.025;

export const HALAL_KEYWORDS_BY_RULE = {
  riba: ['interest', 'intérêt', 'intérêts', 'agios', 'frais de découvert', 'overdraft fee', 'فائدة'],
  maysir: ['lottery', 'loterie', 'casino', 'paris sportifs', 'betting', 'gambling', '1xbet', 'مراهنة'],
  alcohol: [
    // venues & generic terms (merchant-side)
    'bar',
    'pub',
    'brewery',
    'wine',
    'spirits',
    'liquor',
    'cave à vin',
    // generic beverage names commonly found on receipts
    'beer',
    'bière',
    'biere',
    'vin',
    'champagne',
    'whisky',
    'vodka',
    'rhum',
    'rum',
    'tequila',
    'gin',
    'cognac',
    // common Tunisian/European beer brands likely on receipts
    'heineken',
    'celtia',
    'stella',
    'budweiser',
    'corona',
    'kronenbourg',
    'desperados',
    // Arabic
    'خمر',
    'بيرة',
  ],
  pork: [
    'charcuterie',
    'jambon',
    'porc',
    'pork',
    'bacon',
    'lardon',
    'lardons',
    'saucisson',
    'salami',
    'chorizo',
    'prosciutto',
    'mortadelle',
    'mortadella',
    'خنزير',
  ],
  insurance: ['assurance'],
} as const;

export const KNOWN_HALAL_MERCHANTS = [
  'carrefour',
  'monoprix',
  'magasin général',
  'aziza',
  'mg',
  'bolt',
  'taxi',
  'steg',
  'sonede',
  'topnet',
  'orange tunisie',
  'tunisie telecom',
  'ooredoo',
  'pharmacie',
  'clinique',
  'mosquée',
  'mosque',
  'croissant rouge',
  'red crescent',
  'université',
  'école',
  'lycée',
] as const;
