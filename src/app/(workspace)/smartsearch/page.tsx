import Link from 'next/link';
import { getUpstreamAccessToken, requirePageUser } from '@/core/lib/server-auth';
import { NoteContent } from '@/features/notes/components/note-content';
import { SearchQueryBar } from '@/features/notes/components/search-query-bar';
import { getUserNotes } from '@/features/notes/repository';
import { searchNotes } from '@/features/notes/smart-finder';
import type { Note } from '@/features/notes/types';

export default async function SmartSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [user, idToken, params] = await Promise.all([
    requirePageUser('admin', 'user'),
    getUpstreamAccessToken(),
    searchParams,
  ]);

  const query = params.q?.trim() ?? '';
  let notes: Note[] = [];

  if (idToken) {
    try {
      notes = await getUserNotes(user.id, idToken);
    } catch {
      notes = [];
    }
  }

  const results = query ? searchNotes(notes, query) : [];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 md:px-10 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Smart Note Finder</h1>
        <p className="text-sm text-muted-foreground">
          Weighted title, tag, content, and fuzzy subsequence ranking evaluated on the server.
        </p>
      </header>

      <SearchQueryBar initialQuery={query} placeholder="Search titles, tags, or [[links]]..." />

      {!query ? (
        <div className="rounded-lg border border-border bg-surface-subtle px-5 py-8 text-sm text-muted-foreground">
          Enter a keyword to rank across {notes.length} notes.
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface-subtle px-5 py-8 text-sm text-muted-foreground">
          No notes matched <span className="font-mono text-foreground">{query}</span>.
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-card divide-y divide-border">
          {results.map(({ note, score, matchType }) => (
            <div key={note.id} className="p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 dir="auto" className="text-base font-medium text-foreground">
                  {note.title}
                </h2>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-2 py-0.5 rounded bg-surface-subtle border border-border text-muted-foreground">
                    {matchType}
                  </span>
                  <span className="text-primary tabular-nums">score: {score}</span>
                </div>
              </div>
              <NoteContent
                content={note.content}
                linkHref={(target) => `/smartsearch?q=${encodeURIComponent(target)}`}
                maxLines={3}
                className="text-sm text-muted-foreground"
              />
              <Link
                href={`/dashboard?q=${encodeURIComponent(note.title)}`}
                className="inline-block text-xs font-mono text-primary underline underline-offset-4"
              >
                Open in dashboard
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
