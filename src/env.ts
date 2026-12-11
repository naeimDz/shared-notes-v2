import { z } from 'zod';

const DEV_FALLBACK_AUTH_SECRET = 'dev-only-insecure-secret-replace-in-production-32chars';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  AUTH_SECRET: z.string().min(32).optional(),
});

const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_API_URL: z.string().url().optional(),
});

let hasWarnedFallback = false;

export function getAuthSecret(): string {
  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    AUTH_SECRET: process.env.AUTH_SECRET,
  });

  if (!parsed.success) {
    throw new Error(`Invalid server environment configuration: ${parsed.error.message}`);
  }

  const { NODE_ENV, AUTH_SECRET } = parsed.data;

  if (AUTH_SECRET) {
    return AUTH_SECRET;
  }

  if (NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET (minimum 32 characters) must be set in production.');
  }

  if (!hasWarnedFallback && NODE_ENV === 'development') {
    hasWarnedFallback = true;
    console.warn('[env] AUTH_SECRET is not set; using development fallback secret.');
  }

  return DEV_FALLBACK_AUTH_SECRET;
}

export function getPublicEnv() {
  const parsed = clientEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  });

  if (!parsed.success) {
    return {
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      NEXT_PUBLIC_API_URL: undefined,
    };
  }

  return {
    NEXT_PUBLIC_APP_URL: parsed.data.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
    NEXT_PUBLIC_API_URL: parsed.data.NEXT_PUBLIC_API_URL,
  };
}
