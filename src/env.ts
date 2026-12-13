import { z } from 'zod';

const DEV_FALLBACK_AUTH_SECRET = 'dev-only-insecure-secret-replace-in-production-32chars';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  AUTH_SECRET: z.string().min(32).optional(),
  AUTH_PROVIDER: z.enum(['mock', 'firebase']).default('mock'),
});

const firebaseEnvSchema = z.object({
  FIREBASE_API_KEY: z.string().min(1, 'FIREBASE_API_KEY is required when AUTH_PROVIDER=firebase'),
  FIREBASE_PROJECT_ID: z
    .string()
    .min(1, 'FIREBASE_PROJECT_ID is required when AUTH_PROVIDER=firebase'),
});

const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_API_URL: z.string().url().optional(),
});

let hasWarnedFallback = false;

function readServerEnv() {
  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    AUTH_SECRET: process.env.AUTH_SECRET || undefined,
    AUTH_PROVIDER: process.env.AUTH_PROVIDER || undefined,
  });

  if (!parsed.success) {
    throw new Error(`Invalid server environment configuration: ${parsed.error.message}`);
  }

  return parsed.data;
}

export function getAuthSecret(): string {
  const { NODE_ENV, AUTH_SECRET } = readServerEnv();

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

export type AuthProviderName = z.infer<typeof serverEnvSchema>['AUTH_PROVIDER'];

export function getAuthProviderName(): AuthProviderName {
  return readServerEnv().AUTH_PROVIDER;
}

export interface FirebaseServerConfig {
  apiKey: string;
  projectId: string;
}

/**
 * Firebase is reached exclusively over REST from the server, so these values are
 * server-only: nothing Firebase-related is shipped to the browser by the template.
 * Fails fast with a precise message instead of a confusing 400 from Google later.
 */
export function getFirebaseConfig(): FirebaseServerConfig {
  const parsed = firebaseEnvSchema.safeParse({
    FIREBASE_API_KEY: process.env.FIREBASE_API_KEY,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  });

  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Invalid Firebase configuration: ${detail}`);
  }

  return {
    apiKey: parsed.data.FIREBASE_API_KEY,
    projectId: parsed.data.FIREBASE_PROJECT_ID,
  };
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
