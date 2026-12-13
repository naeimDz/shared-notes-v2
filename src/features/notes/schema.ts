import { z } from 'zod';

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

export const createNoteSchema = z.object({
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

export const toggleVisibilitySchema = z.object({
  noteId: z.string().trim().min(1),
  isPublic: z.boolean(),
});

export const deleteNoteSchema = z.object({
  noteId: z.string().trim().min(1),
});
