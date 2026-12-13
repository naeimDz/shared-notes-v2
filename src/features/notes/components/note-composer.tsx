'use client';

import { createNoteAction } from '../actions';
import { NoteForm } from './note-form';

export function NoteComposer() {
  return (
    <NoteForm
      action={createNoteAction}
      heading="New note"
      submitLabel="Save note"
      pendingLabel="Saving..."
      resetOnSuccess
    />
  );
}
