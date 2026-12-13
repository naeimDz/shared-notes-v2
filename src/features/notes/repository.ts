import 'server-only';
import { cache } from 'react';
import {
  type FirestoreDocument,
  firestoreDocId,
  getFirestoreClient,
  readBool,
  readString,
  readStringArray,
  readTimestamp,
  stringArrayField,
  timestampField,
} from '@/core/lib/adapters/firebase/firestore-rest';
import type { Note } from './types';

const NOTE_FIELD_PROJECTION = {
  fields: [
    { fieldPath: 'title' },
    { fieldPath: 'content' },
    { fieldPath: 'authorId' },
    { fieldPath: 'isPublic' },
    { fieldPath: 'tags' },
    { fieldPath: 'linkedNotes' },
    { fieldPath: 'createdAt' },
    { fieldPath: 'updatedAt' },
  ],
};

export function publicNotesCacheTag(uid: string): string {
  return `public-notes:${uid.trim()}`;
}

function mapNoteDocument(doc: FirestoreDocument): Note {
  const fields = doc.fields ?? {};
  return {
    id: firestoreDocId(doc),
    title: readString(fields.title),
    content: readString(fields.content),
    authorId: readString(fields.authorId),
    isPublic: readBool(fields.isPublic),
    tags: readStringArray(fields.tags),
    linkedNotes: readStringArray(fields.linkedNotes),
    createdAt: readTimestamp(fields.createdAt),
    updatedAt: fields.updatedAt ? readTimestamp(fields.updatedAt) : undefined,
  };
}

function sortByNewest(notes: Note[]): Note[] {
  return notes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Fetches published notes with field projection and Next.js Data Cache (`revalidate: 60` + tag).
 * Eliminates redundant Firestore reads on public notebook traffic and invalidates instantly on write.
 */
export const getPublicNotesByAuthor = cache(async (uid: string): Promise<Note[]> => {
  const cleanUid = uid.trim();
  const docs = await getFirestoreClient().runQuery(
    {
      select: NOTE_FIELD_PROJECTION,
      from: [{ collectionId: 'notes' }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            {
              fieldFilter: {
                field: { fieldPath: 'authorId' },
                op: 'EQUAL',
                value: { stringValue: cleanUid },
              },
            },
            {
              fieldFilter: {
                field: { fieldPath: 'isPublic' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
          ],
        },
      },
      limit: 50,
    },
    {
      cacheTag: publicNotesCacheTag(cleanUid),
      revalidateSeconds: 60,
    },
  );

  return sortByNewest(docs.map(mapNoteDocument));
});

/**
 * Deduplicated per-request user notes query with explicit field projection.
 */
export const getUserNotes = cache(async (authorId: string, idToken: string): Promise<Note[]> => {
  const docs = await getFirestoreClient().runQuery(
    {
      select: NOTE_FIELD_PROJECTION,
      from: [{ collectionId: 'notes' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'authorId' },
          op: 'EQUAL',
          value: { stringValue: authorId },
        },
      },
      limit: 100,
    },
    { idToken },
  );

  return sortByNewest(docs.map(mapNoteDocument));
});

export async function createNoteRecord(
  authorId: string,
  idToken: string,
  input: {
    title: string;
    content: string;
    tags: string[];
    linkedNotes: string[];
    isPublic: boolean;
  },
): Promise<Note> {
  const nowField = timestampField();
  const doc = await getFirestoreClient().createDocument(
    'notes',
    {
      title: { stringValue: input.title },
      content: { stringValue: input.content },
      authorId: { stringValue: authorId },
      isPublic: { booleanValue: input.isPublic },
      tags: stringArrayField(input.tags),
      linkedNotes: stringArrayField(input.linkedNotes),
      createdAt: nowField,
      updatedAt: nowField,
    },
    idToken,
  );
  return mapNoteDocument(doc);
}

export async function updateNoteRecord(
  noteId: string,
  idToken: string,
  input: {
    title: string;
    content: string;
    tags: string[];
    linkedNotes: string[];
    isPublic: boolean;
  },
): Promise<Note> {
  const doc = await getFirestoreClient().patchDocument(
    'notes',
    noteId,
    {
      title: { stringValue: input.title },
      content: { stringValue: input.content },
      isPublic: { booleanValue: input.isPublic },
      tags: stringArrayField(input.tags),
      linkedNotes: stringArrayField(input.linkedNotes),
      updatedAt: timestampField(),
    },
    ['title', 'content', 'isPublic', 'tags', 'linkedNotes', 'updatedAt'],
    idToken,
  );
  return mapNoteDocument(doc);
}

export async function setNoteVisibilityRecord(
  noteId: string,
  isPublic: boolean,
  idToken: string,
): Promise<void> {
  await getFirestoreClient().patchDocument(
    'notes',
    noteId,
    {
      isPublic: { booleanValue: isPublic },
      updatedAt: timestampField(),
    },
    ['isPublic', 'updatedAt'],
    idToken,
  );
}

export async function deleteNoteRecord(noteId: string, idToken: string): Promise<void> {
  await getFirestoreClient().deleteDocument('notes', noteId, idToken);
}
