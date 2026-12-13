'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { getUpstreamAccessToken, requireRole } from '@/core/lib/server-auth';
import { rateLimiter, RateLimits, recordAuditEvent } from '@/core/saas';
import { actionErr, actionOk, type ActionResult } from '@/core/types/action-result';
import type { User } from '@/core/types/auth';
import { AuthError } from '@/core/types/auth-adapter';
import {
  createNoteRecord,
  deleteNoteRecord,
  publicNotesCacheTag,
  setNoteVisibilityRecord,
  updateNoteRecord,
} from './repository';
import {
  createNoteSchema,
  deleteNoteSchema,
  extractWikiLinks,
  toggleVisibilitySchema,
  updateNoteSchema,
} from './schema';
import type { Note } from './types';

async function requireNoteMutationSession(): Promise<
  { ok: true; user: User; idToken: string } | { ok: false; error: ActionResult<never> }
> {
  let user: User;
  try {
    user = await requireRole('admin', 'user');
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        ok: false,
        error: actionErr(error.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED', error.message),
      };
    }
    return { ok: false, error: actionErr('UNAUTHORIZED', 'Authentication required.') };
  }

  const idToken = await getUpstreamAccessToken();
  if (!idToken) {
    return {
      ok: false,
      error: actionErr('UNAUTHORIZED', 'Firebase session expired. Please sign in again.'),
    };
  }

  return { ok: true, user, idToken };
}

function revalidateNoteSurface(userId: string, includePublic: boolean): void {
  revalidatePath('/dashboard');
  revalidatePath('/smartsearch');
  if (includePublic) {
    revalidateTag(publicNotesCacheTag(userId), 'max');
    revalidatePath(`/user/${userId}`);
  }
}

export async function createNoteAction(
  _prevState: ActionResult<Note> | null,
  formData: FormData,
): Promise<ActionResult<Note>> {
  const session = await requireNoteMutationSession();
  if (!session.ok) return session.error;

  const rate = await rateLimiter.check(`notes:create:${session.user.id}`, RateLimits.MUTATION);
  if (!rate.allowed) {
    return actionErr('RATE_LIMITED', 'Too many note creations. Please wait a moment.');
  }

  const parsed = createNoteSchema.safeParse({
    title: formData.get('title'),
    content: formData.get('content'),
    tags: formData.get('tags') ?? '',
    isPublic: formData.get('isPublic') === 'on',
  });

  if (!parsed.success) {
    return actionErr(
      'VALIDATION_ERROR',
      'Please review the note fields.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const linkedNotes = extractWikiLinks(parsed.data.content);
    const note = await createNoteRecord(session.user.id, session.idToken, {
      ...parsed.data,
      linkedNotes,
    });

    await recordAuditEvent({
      action: 'note.created',
      actorId: session.user.id,
      actorEmail: session.user.email,
      resource: `notes/${note.id}`,
      metadata: { isPublic: note.isPublic, tagCount: note.tags.length },
    });

    revalidateNoteSurface(session.user.id, note.isPublic);
    return actionOk(note, 'Note saved.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Unable to save note.',
    );
  }
}

export async function updateNoteAction(
  _prevState: ActionResult<Note> | null,
  formData: FormData,
): Promise<ActionResult<Note>> {
  const session = await requireNoteMutationSession();
  if (!session.ok) return session.error;

  const rate = await rateLimiter.check(`notes:update:${session.user.id}`, RateLimits.MUTATION);
  if (!rate.allowed) {
    return actionErr('RATE_LIMITED', 'Too many note edits. Please wait a moment.');
  }

  const parsed = updateNoteSchema.safeParse({
    noteId: formData.get('noteId'),
    title: formData.get('title'),
    content: formData.get('content'),
    tags: formData.get('tags') ?? '',
    isPublic: formData.get('isPublic') === 'on',
  });

  if (!parsed.success) {
    return actionErr(
      'VALIDATION_ERROR',
      'Please review the note fields.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const { noteId, ...fields } = parsed.data;
    const linkedNotes = extractWikiLinks(fields.content);
    const note = await updateNoteRecord(noteId, session.idToken, {
      ...fields,
      linkedNotes,
    });

    await recordAuditEvent({
      action: 'note.updated',
      actorId: session.user.id,
      actorEmail: session.user.email,
      resource: `notes/${note.id}`,
      metadata: { isPublic: note.isPublic, tagCount: note.tags.length },
    });

    // Always invalidate public notebook cache because visibility may flip public -> private.
    revalidateNoteSurface(session.user.id, true);
    return actionOk(note, 'Note updated.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Unable to update note.',
    );
  }
}

export async function toggleNoteVisibilityAction(
  noteId: string,
  nextPublic: boolean,
): Promise<ActionResult<{ noteId: string; isPublic: boolean }>> {
  const session = await requireNoteMutationSession();
  if (!session.ok) return session.error;

  const parsed = toggleVisibilitySchema.safeParse({ noteId, isPublic: nextPublic });
  if (!parsed.success) {
    return actionErr('VALIDATION_ERROR', 'Invalid visibility parameters.');
  }

  try {
    await setNoteVisibilityRecord(parsed.data.noteId, parsed.data.isPublic, session.idToken);
    await recordAuditEvent({
      action: 'note.visibility_updated',
      actorId: session.user.id,
      actorEmail: session.user.email,
      resource: `notes/${parsed.data.noteId}`,
      metadata: { isPublic: parsed.data.isPublic },
    });

    revalidateNoteSurface(session.user.id, true);
    return actionOk(parsed.data, 'Visibility updated.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Failed to update note visibility.',
    );
  }
}

export async function deleteNoteAction(noteId: string): Promise<ActionResult<{ noteId: string }>> {
  const session = await requireNoteMutationSession();
  if (!session.ok) return session.error;

  const parsed = deleteNoteSchema.safeParse({ noteId });
  if (!parsed.success) {
    return actionErr('VALIDATION_ERROR', 'Invalid note ID.');
  }

  try {
    await deleteNoteRecord(parsed.data.noteId, session.idToken);
    await recordAuditEvent({
      action: 'note.deleted',
      actorId: session.user.id,
      actorEmail: session.user.email,
      resource: `notes/${parsed.data.noteId}`,
    });

    revalidateNoteSurface(session.user.id, true);
    return actionOk({ noteId: parsed.data.noteId }, 'Note deleted.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Failed to delete note.',
    );
  }
}
