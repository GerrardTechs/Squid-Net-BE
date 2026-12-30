import 'dotenv/config';
import { z } from 'zod';

const optionalString = z.string().trim().optional().transform((v) => v || undefined);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'harus diawali mongodb:// atau mongodb+srv://'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((v) => v.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ACCESS_TTL: z.string().regex(/^\d+[smh]$/, 'contoh: 15m').default('15m'),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: optionalString,
    SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(10),
    SUPABASE_BUCKET: z.string().min(1).default('product-images'),
    FRONTEND_URL: z.url().default('http://localhost:3000').transform((v) => v.replace(/\/$/, '')),
    MIDTRANS_IS_PRODUCTION: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    MIDTRANS_SERVER_KEY: z.string().min(10),
    ORDER_EXPIRY_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
    SHIPPING_FLAT_COST: z.coerce.number().int().min(0).default(20000),
    CRON_SECRET: z.string().min(32),
    CRON_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(20),
    UPLOAD_MAX_BYTES: z.coerce.number().int().positive().max(5_242_880).default(2_097_152),
    TELEGRAM_BOT_TOKEN: z.string().optional().default(''),
    TELEGRAM_CHAT_ID: z.string().optional().default(''),
  })
  .refine((e) => e.JWT_ACCESS_SECRET !== e.JWT_REFRESH_SECRET, {
    path: ['JWT_REFRESH_SECRET'],
    message: 'harus berbeda dari JWT_ACCESS_SECRET',
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // Logger belum tersedia; nilai env sengaja tidak dicetak.
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Konfigurasi environment tidak valid:\n${issues}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
