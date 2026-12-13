'use client';

import React, { useState, useTransition } from 'react';
import { Globe, Lock, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { deleteNoteAction, toggleNoteVisibilityAction, updateNoteAction } from '../actions';
import type { Note } from '../types';
import { NoteForm } from './note-form';

interface EditableNoteCardProps {
  note: Pick<Note, 'id' | 'title' | 'content' | 'tags' | 'isPublic' | 'linkedNotes'>;
  formattedDate: string;
  children: React.ReactNode;
}

/**
 * Client leaf wrapping SSR-rendered note body (`children`) with interactive controls
 * (edit drawer, visibility toggle, delete). Normal render hydrates zero content logic.
 */
export function EditableNoteCard({ note, formattedDate, children }: EditableNoteCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    startTransition(async () => {
      const result = await toggleNoteVisibilityAction(note.id, !note.isPublic);
      if (result.ok) {
        toast.success(!note.isPublic ? 'Note published.' : 'Note made private.');
      } else {
        toast.error(result.error.message);
      }
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteNoteAction(note.id);
      if (result.ok) {
        toast.success('Note deleted.');
      } else {
        toast.error(result.error.message);
      }
    });
  };

  if (isEditing) {
    return (
      <div className="p-2">
        <NoteForm
          action={updateNoteAction}
          heading="Edit note"
          submitLabel="Update note"
          pendingLabel="Updating..."
          initialNote={note}
          onSuccess={() => setIsEditing(false)}
          onCancel={() => setIsEditing(false)}
        />
      </div>
    );
  }

  return (
    <article className="p-5 flex flex-col justify-between gap-3 h-full">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <h2 dir="auto" className="text-base font-medium text-foreground break-words">
              {note.title}
            </h2>
            <p className="text-xs font-mono text-muted-foreground tabular-nums">
              {formattedDate}
              {note.linkedNotes.length > 0 && ` · ${note.linkedNotes.length} links`}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={handleToggle}
              aria-label={note.isPublic ? 'Make note private' : 'Publish note'}
              className="h-8 px-2 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              {note.isPublic ? (
                <Globe className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{note.isPublic ? 'Public' : 'Private'}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isPending}
              onClick={() => setIsEditing(true)}
              aria-label="Edit note"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isPending}
              onClick={handleDelete}
              aria-label="Delete note"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {children}
      </div>
    </article>
  );
}
