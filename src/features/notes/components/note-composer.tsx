'use client';

import React, { useActionState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createNoteAction } from '../actions';

export function NoteComposer() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(createNoteAction, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message ?? 'Note saved.');
      formRef.current?.reset();
    } else if (!state.error.fieldErrors) {
      toast.error(state.error.message);
    }
  }, [state]);

  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="rounded-lg border border-border bg-card p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-foreground">New note</h2>
        <span className="text-xs font-mono text-muted-foreground">Supports [[wiki-links]]</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="note-title">Title</Label>
          <Input
            id="note-title"
            name="title"
            required
            placeholder="Architecture notes"
            aria-invalid={Boolean(fieldErrors?.title)}
          />
          {fieldErrors?.title?.[0] && (
            <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="note-tags">Tags (comma separated)</Label>
          <Input id="note-tags" name="tags" placeholder="nextjs, architecture, rsc" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="note-content">Content</Label>
        <textarea
          id="note-content"
          name="content"
          required
          rows={3}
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
            className="rounded border-input accent-primary"
          />
          <span>Publish to public notebook (/user/uid)</span>
        </label>
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? 'Saving...' : 'Save note'}
        </Button>
      </div>
    </form>
  );
}
