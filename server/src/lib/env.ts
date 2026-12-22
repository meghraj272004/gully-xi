import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment variables: ${details}`);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const allowedOrigins = Array.from(
  new Set(
    env.CLIENT_URL.split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean)
      .flatMap((origin) => {
        if (!isProduction && origin.includes('localhost')) {
          return [origin, origin.replace('localhost', '127.0.0.1')];
        }
        if (!isProduction && origin.includes('127.0.0.1')) {
          return [origin, origin.replace('127.0.0.1', 'localhost')];
        }
        return [origin];
      }),
  ),
);
