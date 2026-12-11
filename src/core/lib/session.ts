import { z } from 'zod';
import { getAuthSecret } from '@/env';
import type { SessionPayload, User } from '@/core/types/auth';

export const SESSION_COOKIE_NAME = 'app_session';
export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const sessionPayloadSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  role: z.enum(['admin', 'user', 'guest']),
  name: z.string().min(1),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
});

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  );
}

/**
 * Signs a user session payload using HMAC-SHA256 via Web Crypto API.
 * Safe in both Edge Runtime (middleware) and Node.js (RSC / Server Actions).
 */
export async function signSessionToken(
  user: User,
  options: { secret?: string; ttlSeconds?: number; nowSeconds?: number } = {},
): Promise<string> {
  const secret = options.secret ?? getAuthSecret();
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttl = options.ttlSeconds ?? DEFAULT_SESSION_TTL_SECONDS;

  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    iat: now,
    exp: now + ttl,
  };

  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret, 'sign');
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(encodedPayload));
  const encodedSignature = toBase64Url(new Uint8Array(signatureBuffer));

  return `${encodedPayload}.${encodedSignature}`;
}

/**
 * Verifies an HMAC-SHA256 session token and validates expiration and schema.
 * Returns null for malformed, tampered, or expired tokens.
 */
export async function verifySessionToken(
  token: string | undefined | null,
  options: { secret?: string; nowSeconds?: number } = {},
): Promise<User | null> {
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSignature] = parts;
  if (!encodedPayload || !encodedSignature) return null;

  const signatureBytes = fromBase64Url(encodedSignature);
  const payloadBytes = fromBase64Url(encodedPayload);
  if (!signatureBytes || !payloadBytes) return null;

  const secret = options.secret ?? getAuthSecret();
  const key = await importHmacKey(secret, 'verify');

  const isValid = await crypto.subtle.verify(
    'HMAC',
    key,
    signatureBytes as BufferSource,
    encoder.encode(encodedPayload),
  );

  if (!isValid) return null;

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(decoder.decode(payloadBytes));
  } catch {
    return null;
  }

  const parsed = sessionPayloadSchema.safeParse(rawJson);
  if (!parsed.success) return null;

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (parsed.data.exp <= now) return null;

  return {
    id: parsed.data.sub,
    email: parsed.data.email,
    role: parsed.data.role,
    name: parsed.data.name,
  };
}
