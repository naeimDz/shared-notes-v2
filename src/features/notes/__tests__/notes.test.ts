import { describe, expect, it } from 'vitest';
import {
  createNoteSchema,
  extractWikiLinks,
  splitWikiContent,
  updateNoteSchema,
} from '@/features/notes/schema';
import { searchNotes } from '@/features/notes/smart-finder';
import type { Note } from '@/features/notes/types';

const SAMPLE_NOTES: Note[] = [
  {
    id: '1',
    title: 'Server Actions Security',
    content: 'Validate with Zod and [[requireRole]] before mutating.',
    authorId: 'u1',
    isPublic: true,
    tags: ['nextjs', 'security'],
    linkedNotes: ['requireRole'],
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    title: 'Firestore Indexing',
    content: 'Composite indexes support public notebook queries.',
    authorId: 'u1',
    isPublic: false,
    tags: ['firebase'],
    linkedNotes: [],
    createdAt: '2025-01-01T00:00:00.000Z',
  },
];

describe('Notes Domain & SmartNoteFinder', () => {
  it('extracts unique wiki-links from content', () => {
    expect(
      extractWikiLinks('Connect [[Server Actions]] with [[RSC]] and [[Server Actions]].'),
    ).toEqual(['Server Actions', 'RSC']);
  });

  it('parses comma-separated tags and trims fields', () => {
    const parsed = createNoteSchema.parse({
      title: '  My Note  ',
      content: 'Body text',
      tags: ' nextjs , firebase , nextjs ',
      isPublic: true,
    });
    expect(parsed.title).toBe('My Note');
    expect(parsed.tags).toEqual(['nextjs', 'firebase']);
  });

  it('ranks exact title and tag matches above content matches', () => {
    const results = searchNotes(SAMPLE_NOTES, 'security');
    expect(results).toHaveLength(1);
    expect(results[0].note.id).toBe('1');
    expect(results[0].score).toBeGreaterThanOrEqual(70);
  });

  it('splits content cleanly into plain segments and wiki-link tokens', () => {
    expect(splitWikiContent('Read [[RSC]] and [[Server Actions]] first.')).toEqual([
      { type: 'text', value: 'Read ' },
      { type: 'link', value: 'RSC' },
      { type: 'text', value: ' and ' },
      { type: 'link', value: 'Server Actions' },
      { type: 'text', value: ' first.' },
    ]);
  });

  it('validates updateNoteSchema with noteId and normalized tags', () => {
    const parsed = updateNoteSchema.parse({
      noteId: '  note-7  ',
      title: 'Updated Title',
      content: 'Body [[Link]]',
      tags: 'alpha, beta, alpha',
      isPublic: false,
    });
    expect(parsed.noteId).toBe('note-7');
    expect(parsed.tags).toEqual(['alpha', 'beta']);
  });
});
