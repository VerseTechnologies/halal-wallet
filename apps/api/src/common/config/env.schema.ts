/**
 * Zod-validated environment. Loaded once at boot; missing/invalid values fail fast.
 */
import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // Database
  DATABASE_URL: z.string().url(),

  // API
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_BASE_URL: z.string().url(),
  WEB_BASE_URL: z.string().url(),

  // Auth
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.string().min(2).default('15m'),
  JWT_REFRESH_TTL: z.string().min(2).default('30d'),

  // OTP
  OTP_PROVIDER: z.enum(['console', 'twilio']).default('console'),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),

  // Storage
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  STORAGE_PUBLIC_URL: z.string().url(),

  // OVH AI
  OVH_AI_ENDPOINT_URL: z.string().url(),
  OVH_AI_API_KEY: z.string().min(20),
  OVH_AI_TEXT_MODEL: z.string().default('Mixtral-8x22B-Instruct-v0.1'),
  OVH_AI_EMBEDDING_MODEL: z.string().default('bge-multilingual-gemma2'),
  OVH_AI_VISION_MODEL: z.string().default('Qwen2.5-VL-72B-Instruct'),
  OVH_AI_IMAGE_MODEL: z.string().default('stable-diffusion-xl-base-v10'),
});

export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n  - ');
    throw new Error(`Invalid environment:\n  - ${issues}`);
  }
  return parsed.data;
}
