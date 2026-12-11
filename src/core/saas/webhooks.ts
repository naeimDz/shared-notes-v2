const encoder = new TextEncoder();

/**
 * Constant-time string comparison for hex signatures.
 * Prevents timing side-channel leaks in both Edge and Node runtimes.
 */
function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

export async function computeHmacSha256Hex(payload: string, secret: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API is unavailable in this runtime.');
  }

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
): Promise<boolean> {
  if (!signature || !secret) return false;
  const expected = await computeHmacSha256Hex(payload, secret);
  return constantTimeEqual(signature.toLowerCase(), expected.toLowerCase());
}

/**
 * Verifies Stripe-Signature (`t=<unix>,v1=<hex>`) with replay-window enforcement.
 */
export async function verifyStripeWebhook(
  payload: string,
  stripeSignature: string,
  webhookSecret: string,
  options: { toleranceSeconds?: number; nowSeconds?: number } = {},
): Promise<boolean> {
  const tolerance = options.toleranceSeconds ?? 300;
  const nowSeconds = options.nowSeconds ?? Math.floor(Date.now() / 1000);

  const parts = stripeSignature.split(',').map((part) => part.trim());
  const timestampRaw = parts.find((p) => p.startsWith('t='))?.slice(2);
  const v1Signatures = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));

  if (!timestampRaw || v1Signatures.length === 0) return false;

  const timestamp = Number(timestampRaw);
  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > tolerance) {
    return false;
  }

  const signedPayload = `${timestampRaw}.${payload}`;
  const expected = await computeHmacSha256Hex(signedPayload, webhookSecret);

  return v1Signatures.some((sig) => constantTimeEqual(sig.toLowerCase(), expected.toLowerCase()));
}

export function calculateRetryDelay(attemptNumber: number, baseMs = 1000, maxMs = 30000): number {
  return Math.min(baseMs * Math.pow(2, Math.max(0, attemptNumber)), maxMs);
}

export const WebhookEvents = {
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  SUBSCRIPTION_CREATED: 'subscription.created',
  SUBSCRIPTION_CANCELLED: 'subscription.cancelled',
  PAYMENT_SUCCEEDED: 'payment.succeeded',
  PAYMENT_FAILED: 'payment.failed',
} as const;
