'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { getUpstreamAccessToken, requireRole } from '@/core/lib/server-auth';
import { rateLimiter, RateLimits, recordAuditEvent } from '@/core/saas';
import { actionErr, actionOk, type ActionResult } from '@/core/types/action-result';
import { AuthError } from '@/core/types/auth-adapter';
import {
  createNoteRecord,
  deleteNoteRecord,
  publicNotesCacheTag,
  setNoteVisibilityRecord,
} from './repository';
import {
  createNoteSchema,
  deleteNoteSchema,
  extractWikiLinks,
  toggleVisibilitySchema,
} from './schema';
import type { Note } from './types';

export async function createNoteAction(
  _prevState: ActionResult<Note> | null,
  formData: FormData,
): Promise<ActionResult<Note>> {
  let user;
  try {
    user = await requireRole('admin', 'user');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr(error.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED', error.message);
    }
    return actionErr('UNAUTHORIZED', 'Authentication required.');
  }

  const idToken = await getUpstreamAccessToken();
  if (!idToken) {
    return actionErr('UNAUTHORIZED', 'Firebase session expired. Please sign in again.');
  }

  const rate = await rateLimiter.check(`notes:create:${user.id}`, RateLimits.MUTATION);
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
    const note = await createNoteRecord(user.id, idToken, {
      ...parsed.data,
      linkedNotes,
    });

    await recordAuditEvent({
      action: 'note.created',
      actorId: user.id,
      actorEmail: user.email,
      resource: `notes/${note.id}`,
      metadata: { isPublic: note.isPublic, tagCount: note.tags.length },
    });

    revalidatePath('/dashboard');
    revalidatePath('/smartsearch');
    if (note.isPublic) {
      revalidateTag(publicNotesCacheTag(user.id), 'max');
      revalidatePath(`/user/${user.id}`);
    }
    return actionOk(note, 'Note saved.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Unable to save note.',
    );
  }
}

export async function toggleNoteVisibilityAction(
  noteId: string,
  nextPublic: boolean,
): Promise<ActionResult<{ noteId: string; isPublic: boolean }>> {
  let user;
  try {
    user = await requireRole('admin', 'user');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr(error.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED', error.message);
    }
    return actionErr('UNAUTHORIZED', 'Authentication required.');
  }

  const idToken = await getUpstreamAccessToken();
  if (!idToken) {
    return actionErr('UNAUTHORIZED', 'Firebase session expired. Please sign in again.');
  }

  const parsed = toggleVisibilitySchema.safeParse({ noteId, isPublic: nextPublic });
  if (!parsed.success) {
    return actionErr('VALIDATION_ERROR', 'Invalid visibility parameters.');
  }

  try {
    await setNoteVisibilityRecord(parsed.data.noteId, parsed.data.isPublic, idToken);
    await recordAuditEvent({
      action: 'note.visibility_updated',
      actorId: user.id,
      actorEmail: user.email,
      resource: `notes/${parsed.data.noteId}`,
      metadata: { isPublic: parsed.data.isPublic },
    });

    revalidatePath('/dashboard');
    revalidateTag(publicNotesCacheTag(user.id), 'max');
    revalidatePath(`/user/${user.id}`);
    return actionOk(parsed.data, 'Visibility updated.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Failed to update note visibility.',
    );
  }
}

export async function deleteNoteAction(noteId: string): Promise<ActionResult<{ noteId: string }>> {
  let user;
  try {
    user = await requireRole('admin', 'user');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr(error.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED', error.message);
    }
    return actionErr('UNAUTHORIZED', 'Authentication required.');
  }

  const idToken = await getUpstreamAccessToken();
  if (!idToken) {
    return actionErr('UNAUTHORIZED', 'Firebase session expired. Please sign in again.');
  }

  const parsed = deleteNoteSchema.safeParse({ noteId });
  if (!parsed.success) {
    return actionErr('VALIDATION_ERROR', 'Invalid note ID.');
  }

  try {
    await deleteNoteRecord(parsed.data.noteId, idToken);
    await recordAuditEvent({
      action: 'note.deleted',
      actorId: user.id,
      actorEmail: user.email,
      resource: `notes/${parsed.data.noteId}`,
    });

    revalidatePath('/dashboard');
    revalidatePath('/smartsearch');
    revalidateTag(publicNotesCacheTag(user.id), 'max');
    revalidatePath(`/user/${user.id}`);
    return actionOk({ noteId: parsed.data.noteId }, 'Note deleted.');
  } catch (error) {
    return actionErr(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Failed to delete note.',
    );
  }
}
