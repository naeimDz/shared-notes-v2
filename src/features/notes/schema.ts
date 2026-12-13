import { z } from 'zod';

export type ContentSegment = { type: 'text'; value: string } | { type: 'link'; value: string };

export function extractWikiLinks(text: string): string[] {
  const pattern = /\[\[([^\]]+)\]\]/g;
  const links = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const clean = match[1]?.trim();
    if (clean) links.add(clean);
  }
  return Array.from(links);
}

/**
 * Splits note body text into plain segments and `[[wiki-link]]` tokens
 * so Server Components can link references without bundling a client markdown parser.
 */
export function splitWikiContent(text: string): ContentSegment[] {
  const segments: ContentSegment[] = [];
  const pattern = /\[\[([^\]]+)\]\]/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) {
      segments.push({ type: 'text', value: text.slice(cursor, match.index) });
    }
    const clean = match[1]?.trim();
    if (clean) {
      segments.push({ type: 'link', value: clean });
    } else {
      segments.push({ type: 'text', value: match[0] });
    }
    cursor = match.index + match[0].length;
  }

  if (cursor < text.length) {
    segments.push({ type: 'text', value: text.slice(cursor) });
  }

  return segments;
}

const noteFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(160, 'Title must be 160 characters or fewer'),
  content: z
    .string()
    .trim()
    .min(1, 'Content is required')
    .max(20_000, 'Content is too long'),
  tags: z
    .string()
    .optional()
    .default('')
    .transform((raw) =>
      Array.from(
        new Set(
          raw
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      ).slice(0, 12),
    ),
  isPublic: z.boolean().optional().default(false),
});

export const createNoteSchema = noteFieldsSchema;

export const updateNoteSchema = noteFieldsSchema.extend({
  noteId: z.string().trim().min(1, 'Note ID is required'),
});

export const toggleVisibilitySchema = z.object({
  noteId: z.string().trim().min(1),
  isPublic: z.boolean(),
});

export const deleteNoteSchema = z.object({
  noteId: z.string().trim().min(1),
});
