'use client';

import React, { useActionState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ActionResult } from '@/core/types/action-result';
import type { Note } from '../types';

type NoteMutationAction = (
  prevState: ActionResult<Note> | null,
  formData: FormData,
) => Promise<ActionResult<Note>>;

interface NoteFormProps {
  action: NoteMutationAction;
  heading: string;
  submitLabel: string;
  pendingLabel: string;
  initialNote?: Pick<Note, 'id' | 'title' | 'content' | 'tags' | 'isPublic'>;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function NoteForm({
  action,
  heading,
  submitLabel,
  pendingLabel,
  initialNote,
  resetOnSuccess = false,
  onSuccess,
  onCancel,
}: NoteFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(action, null);
  const idPrefix = initialNote ? `edit-${initialNote.id}` : 'create';

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message ?? 'Note saved.');
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.();
    } else if (!state.error.fieldErrors) {
      toast.error(state.error.message);
    }
  }, [state, resetOnSuccess, onSuccess]);

  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="rounded-lg border border-border bg-card p-5 space-y-4"
    >
      {initialNote && <input type="hidden" name="noteId" value={initialNote.id} />}

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-foreground">{heading}</h2>
        <span className="text-xs font-mono text-muted-foreground">Supports [[wiki-links]]</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-title`}>Title</Label>
          <Input
            id={`${idPrefix}-title`}
            name="title"
            required
            dir="auto"
            defaultValue={initialNote?.title ?? ''}
            placeholder="Architecture notes / عنوان الفكرة"
            aria-invalid={Boolean(fieldErrors?.title)}
          />
          {fieldErrors?.title?.[0] && (
            <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-tags`}>Tags (comma separated)</Label>
          <Input
            id={`${idPrefix}-tags`}
            name="tags"
            dir="auto"
            defaultValue={initialNote?.tags.join(', ') ?? ''}
            placeholder="nextjs, architecture, rsc"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-content`}>Content</Label>
        <textarea
          id={`${idPrefix}-content`}
          name="content"
          required
          dir="auto"
          rows={initialNote ? 5 : 3}
          defaultValue={initialNote?.content ?? ''}
          placeholder="Write your idea and link concepts like [[Server Actions]]..."
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        {fieldErrors?.content?.[0] && (
          <p className="text-xs text-destructive">{fieldErrors.content[0]}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            name="isPublic"
            defaultChecked={initialNote?.isPublic ?? false}
            className="rounded border-input accent-primary"
          />
          <span>Publish to public notebook (/user/uid)</span>
        </label>

        <div className="flex items-center gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
          )}
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? pendingLabel : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
