import 'server-only';
import { getFirebaseConfig } from '@/env';
import { CircuitBreaker, retryWithBackoff } from '@/core/saas/graceful-degradation';

export type FirestoreValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } };

export interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

interface FirestoreRunQueryItem {
  document?: FirestoreDocument;
}

export type FirestoreErrorCode = 'UNAVAILABLE' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'BAD_REQUEST';

export class FirestoreError extends Error {
  readonly code: FirestoreErrorCode;
  readonly status: number;

  constructor(message: string, code: FirestoreErrorCode, status: number) {
    super(message);
    this.name = 'FirestoreError';
    this.code = code;
    this.status = status;
  }
}

/** True only for transient upstream outages (network failure, 429, 5xx). */
export function isFirestoreOutage(error: unknown): boolean {
  return error instanceof FirestoreError && error.code === 'UNAVAILABLE';
}

export interface FirestoreQueryOptions {
  idToken?: string | null;
  cacheTag?: string;
  revalidateSeconds?: number;
}

export interface FirestoreClientOptions {
  projectId: string;
  fetchImpl?: typeof fetch;
  breaker?: CircuitBreaker;
}

export function firestoreDocId(doc: FirestoreDocument): string {
  return doc.name?.split('/').pop() ?? '';
}

export function readString(field: FirestoreValue | undefined, fallback = ''): string {
  return field && 'stringValue' in field ? field.stringValue : fallback;
}

export function readBool(field: FirestoreValue | undefined, fallback = false): boolean {
  return field && 'booleanValue' in field ? field.booleanValue : fallback;
}

export function readNumber(field: FirestoreValue | undefined, fallback = 0): number {
  if (!field) return fallback;
  if ('integerValue' in field) {
    const parsed = Number.parseInt(field.integerValue, 10);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  if ('doubleValue' in field) return field.doubleValue;
  return fallback;
}

export function readTimestamp(field: FirestoreValue | undefined): string {
  if (field && 'timestampValue' in field) return field.timestampValue;
  if (field && 'stringValue' in field) return field.stringValue;
  return new Date(0).toISOString();
}

export function readStringArray(field: FirestoreValue | undefined): string[] {
  if (!field || !('arrayValue' in field) || !field.arrayValue.values) return [];
  return field.arrayValue.values
    .map((v) => ('stringValue' in v ? v.stringValue : ''))
    .filter(Boolean);
}

export function stringArrayField(items: readonly string[]): FirestoreValue {
  return {
    arrayValue: {
      values: items.map((item) => ({ stringValue: item })),
    },
  };
}

export function timestampField(value: Date | string = new Date()): FirestoreValue {
  const iso = value instanceof Date ? value.toISOString() : value;
  return { timestampValue: iso };
}

function encodeSegment(segment: string): string {
  return encodeURIComponent(segment);
}

function mapStatusToCode(status: number): FirestoreErrorCode {
  if (status === 401 || status === 403) return 'UNAUTHORIZED';
  if (status === 404) return 'NOT_FOUND';
  if (status === 429 || status >= 500) return 'UNAVAILABLE';
  return 'BAD_REQUEST';
}

/**
 * Stateless Firestore v1 REST client for Next.js Server Components & Server Actions.
 *
 * Uses explicit Next.js Data Cache (`tags` + `revalidate`) for public reads and
 * `no-store` for authenticated user queries and mutations, avoiding client SDK bloat.
 */
export class FirestoreRestClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker: CircuitBreaker;

  constructor(options: FirestoreClientOptions) {
    this.baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeSegment(
      options.projectId,
    )}/databases/(default)/documents`;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.breaker =
      options.breaker ??
      new CircuitBreaker({
        failureThreshold: 4,
        resetTimeoutMs: 30_000,
        isFailure: isFirestoreOutage,
      });
  }

  private async request<T>(
    path: string,
    init: RequestInit & { idToken?: string | null },
    cacheInit: RequestInit = { cache: 'no-store' },
  ): Promise<T> {
    const { idToken, headers: extraHeaders, ...restInit } = init;
    return this.breaker.execute(() =>
      retryWithBackoff(
        async () => {
          let res: Response;
          try {
            res = await this.fetchImpl(`${this.baseUrl}${path}`, {
              ...restInit,
              headers: {
                'Content-Type': 'application/json',
                ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                ...extraHeaders,
              },
              ...cacheInit,
            });
          } catch {
            throw new FirestoreError('Firestore endpoint is unreachable.', 'UNAVAILABLE', 503);
          }

          if (!res.ok) {
            const text = await res.text().catch(() => '');
            throw new FirestoreError(
              `Firestore request failed (${res.status}): ${text}`,
              mapStatusToCode(res.status),
              res.status,
            );
          }

          if (res.status === 204) return undefined as T;
          return (await res.json()) as T;
        },
        {
          maxRetries: 2,
          baseDelayMs: 250,
          shouldRetry: isFirestoreOutage,
        },
      ),
    );
  }

  private buildCacheInit(options: FirestoreQueryOptions): RequestInit {
    if (options.cacheTag && options.revalidateSeconds !== undefined) {
      return {
        next: {
          revalidate: options.revalidateSeconds,
          tags: [options.cacheTag],
        },
      };
    }
    return { cache: 'no-store' };
  }

  async runQuery(
    structuredQuery: Record<string, unknown>,
    options: FirestoreQueryOptions = {},
  ): Promise<FirestoreDocument[]> {
    const items = await this.request<FirestoreRunQueryItem[]>(
      ':runQuery',
      {
        method: 'POST',
        idToken: options.idToken,
        body: JSON.stringify({ structuredQuery }),
      },
      this.buildCacheInit(options),
    );

    return items
      .filter((item): item is { document: FirestoreDocument } => Boolean(item.document))
      .map((item) => item.document);
  }

  async getDocument(
    collection: string,
    documentId: string,
    options: FirestoreQueryOptions = {},
  ): Promise<FirestoreDocument | null> {
    try {
      return await this.request<FirestoreDocument>(
        `/${encodeSegment(collection)}/${encodeSegment(documentId)}`,
        {
          method: 'GET',
          idToken: options.idToken,
        },
        this.buildCacheInit(options),
      );
    } catch (error) {
      if (error instanceof FirestoreError && error.code === 'NOT_FOUND') {
        return null;
      }
      throw error;
    }
  }

  async createDocument(
    collection: string,
    fields: Record<string, FirestoreValue>,
    idToken: string,
    documentId?: string,
  ): Promise<FirestoreDocument> {
    const suffix = documentId ? `?documentId=${encodeSegment(documentId)}` : '';
    return this.request<FirestoreDocument>(
      `/${encodeSegment(collection)}${suffix}`,
      {
        method: 'POST',
        idToken,
        body: JSON.stringify({ fields }),
      },
    );
  }

  async patchDocument(
    collection: string,
    documentId: string,
    fields: Record<string, FirestoreValue>,
    updateMaskFields: readonly string[],
    idToken: string,
  ): Promise<FirestoreDocument> {
    const params = new URLSearchParams();
    for (const fieldPath of updateMaskFields) {
      params.append('updateMask.fieldPaths', fieldPath);
    }
    return this.request<FirestoreDocument>(
      `/${encodeSegment(collection)}/${encodeSegment(documentId)}?${params.toString()}`,
      {
        method: 'PATCH',
        idToken,
        body: JSON.stringify({ fields }),
      },
    );
  }

  async deleteDocument(collection: string, documentId: string, idToken: string): Promise<void> {
    await this.request<void>(
      `/${encodeSegment(collection)}/${encodeSegment(documentId)}`,
      {
        method: 'DELETE',
        idToken,
      },
    );
  }
}

let cachedClient: FirestoreRestClient | null = null;
let cachedProjectId: string | null = null;

export function getFirestoreClient(): FirestoreRestClient {
  const { projectId } = getFirebaseConfig();
  if (!cachedClient || cachedProjectId !== projectId) {
    cachedClient = new FirestoreRestClient({ projectId });
    cachedProjectId = projectId;
  }
  return cachedClient;
}
