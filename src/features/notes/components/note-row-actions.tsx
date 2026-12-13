'use client';

import { useTransition } from 'react';
import { Globe, Lock, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { deleteNoteAction, toggleNoteVisibilityAction } from '../actions';

export function NoteRowActions({
  noteId,
  isPublic,
}: {
  noteId: string;
  isPublic: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    startTransition(async () => {
      const result = await toggleNoteVisibilityAction(noteId, !isPublic);
      if (result.ok) {
        toast.success(!isPublic ? 'Note published.' : 'Note made private.');
      } else {
        toast.error(result.error.message);
      }
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteNoteAction(noteId);
      if (result.ok) {
        toast.success('Note deleted.');
      } else {
        toast.error(result.error.message);
      }
    });
  };

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={handleToggle}
        aria-label={isPublic ? 'Make note private' : 'Publish note'}
        className="h-8 px-2 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
      >
        {isPublic ? <Globe className="w-3.5 h-3.5 text-primary" /> : <Lock className="w-3.5 h-3.5" />}
        <span>{isPublic ? 'Public' : 'Private'}</span>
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
  );
}
