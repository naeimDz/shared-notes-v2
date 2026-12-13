import { describe, expect, it, vi } from 'vitest';
import {
  FirestoreError,
  FirestoreRestClient,
  firestoreDocId,
  isFirestoreOutage,
  readBool,
  readNumber,
  readString,
  readStringArray,
  readTimestamp,
  stringArrayField,
  timestampField,
} from '@/core/lib/adapters/firebase/firestore-rest';
import { CircuitBreaker } from '@/core/saas/graceful-degradation';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('FirestoreRestClient & value helpers', () => {
  it('decodes Firestore REST document fields cleanly', () => {
    const doc = {
      name: 'projects/demo/databases/(default)/documents/notes/note-42',
      fields: {
        title: { stringValue: 'Architecture ADR' },
        isPublic: { booleanValue: true },
        views: { integerValue: '128' },
        tags: stringArrayField(['nextjs', 'firebase']),
        createdAt: timestampField('2026-06-01T10:00:00.000Z'),
      },
    };

    expect(firestoreDocId(doc)).toBe('note-42');
    expect(readString(doc.fields.title)).toBe('Architecture ADR');
    expect(readBool(doc.fields.isPublic)).toBe(true);
    expect(readNumber(doc.fields.views)).toBe(128);
    expect(readStringArray(doc.fields.tags)).toEqual(['nextjs', 'firebase']);
    expect(readTimestamp(doc.fields.createdAt)).toBe('2026-06-01T10:00:00.000Z');
  });

  it('runs structured queries with Next.js cache tags when configured and skips empty query markers', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse([
        {
          document: {
            name: 'projects/demo/databases/(default)/documents/notes/n1',
            fields: { title: { stringValue: 'Hello' } },
          },
        },
        { readTime: '2026-06-01T10:00:00Z' },
      ]),
    );

    const client = new FirestoreRestClient({ projectId: 'demo', fetchImpl: fetchMock });
    const docs = await client.runQuery(
      { from: [{ collectionId: 'notes' }] },
      { cacheTag: 'public-notes:u1', revalidateSeconds: 60 },
    );

    expect(docs).toHaveLength(1);
    expect(firestoreDocId(docs[0]!)).toBe('n1');

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(
      'https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents:runQuery',
    );
    expect((init as RequestInit & { next?: unknown }).next).toEqual({
      revalidate: 60,
      tags: ['public-notes:u1'],
    });
  });

  it('returns null on 404 in getDocument and does not trip the circuit breaker on 403', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      resetTimeoutMs: 30_000,
      isFailure: isFirestoreOutage,
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'NOT_FOUND' } }, 404))
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'PERMISSION_DENIED' } }, 403))
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'PERMISSION_DENIED' } }, 403));

    const client = new FirestoreRestClient({ projectId: 'demo', fetchImpl: fetchMock, breaker });

    const missing = await client.getDocument('notes', 'missing');
    expect(missing).toBeNull();

    await expect(client.deleteDocument('notes', 'forbidden', 'tok')).rejects.toThrow(FirestoreError);
    await expect(client.deleteDocument('notes', 'forbidden', 'tok')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(breaker.getState()).toBe('closed');
  });

  it('sends updateMask.fieldPaths on patchDocument', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        name: 'projects/demo/databases/(default)/documents/notes/n1',
        fields: { isPublic: { booleanValue: true } },
      }),
    );

    const client = new FirestoreRestClient({ projectId: 'demo', fetchImpl: fetchMock });
    await client.patchDocument(
      'notes',
      'n1',
      { isPublic: { booleanValue: true } },
      ['isPublic', 'updatedAt'],
      'user-tok',
    );

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/notes/n1?updateMask.fieldPaths=isPublic&updateMask.fieldPaths=updatedAt');
    expect(init?.method).toBe('PATCH');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer user-tok');
  });
});
