import { getPublicEnv } from '@/env';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
}

/**
 * Lightweight, zero-dependency typed fetch wrapper with timeout and structured errors.
 * Works in both Server Components / Actions and Client Components.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, timeoutMs = 10_000, headers, ...init } = options;
  const { NEXT_PUBLIC_API_URL } = getPublicEnv();

  const url = path.startsWith('http')
    ? path
    : `${(NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: init.signal ?? controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const contentType = response.headers.get('content-type') ?? '';
    const parsedBody: unknown = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null);

    if (!response.ok) {
      const errorMessage =
        typeof parsedBody === 'object' &&
        parsedBody !== null &&
        'message' in parsedBody &&
        typeof (parsedBody as { message: unknown }).message === 'string'
          ? (parsedBody as { message: string }).message
          : response.statusText || 'Request failed';

      throw new ApiClientError(errorMessage, response.status, parsedBody);
    }

    return parsedBody as T;
  } finally {
    clearTimeout(timeout);
  }
}
