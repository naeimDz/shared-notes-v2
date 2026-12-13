import { Suspense } from 'react';
import Link from 'next/link';
import { getUpstreamAccessToken, requirePageUser } from '@/core/lib/server-auth';
import { formatDate } from '@/core/utils';
import { NoteComposer } from '@/features/notes/components/note-composer';
import { NoteRowActions } from '@/features/notes/components/note-row-actions';
import { SearchQueryBar } from '@/features/notes/components/search-query-bar';
import { getUserNotes } from '@/features/notes/repository';
import { searchNotes } from '@/features/notes/smart-finder';
import type { Note } from '@/features/notes/types';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string }>;
}) {
  const [user, params] = await Promise.all([requirePageUser('admin', 'user'), searchParams]);
  const query = params.q?.trim() ?? '';
  const selectedTag = params.tag?.trim() ?? '';

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 md:px-10 space-y-8">
      {/* Shell & composer stream immediately with 0ms Firestore wait for fast LCP */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Knowledge Garden</h1>
          <p className="text-sm text-muted-foreground">
            Server-streamed Firestore workspace for {user.email}.
          </p>
        </div>
        <Link
          href={`/user/${user.id}`}
          className="text-xs font-mono text-primary underline underline-offset-4"
        >
          Public notebook (/user/{user.id.slice(0, 8)}…)
        </Link>
      </header>

      <NoteComposer />

      <Suspense key={`${query}:${selectedTag}`} fallback={<NotesFeedSkeleton />}>
        <NotesFeedSection userId={user.id} query={query} selectedTag={selectedTag} />
      </Suspense>
    </div>
  );
}

function NotesFeedSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-lg border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="p-4 space-y-2">
            <div className="h-3 w-20 bg-muted animate-pulse rounded" />
            <div className="h-7 w-14 bg-muted animate-pulse rounded" />
          </div>
        ))}
      </div>
      <div className="h-36 w-full bg-muted/50 animate-pulse rounded-lg border border-border" />
    </div>
  );
}

async function NotesFeedSection({
  userId,
  query,
  selectedTag,
}: {
  userId: string;
  query: string;
  selectedTag: string;
}) {
  const idToken = await getUpstreamAccessToken();
  let notes: Note[] = [];
  let fetchError: string | null = null;

  if (!idToken) {
    fetchError = 'Firebase token missing or expired. Sign in again to load private notes.';
  } else {
    try {
      notes = await getUserNotes(userId, idToken);
    } catch (error) {
      fetchError = error instanceof Error ? error.message : 'Unable to fetch notes from Firestore.';
    }
  }

  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags))).sort();
  const publicCount = notes.filter((n) => n.isPublic).length;
  const linksCount = notes.reduce((sum, n) => sum + n.linkedNotes.length, 0);

  let displayed = query ? searchNotes(notes, query).map((r) => r.note) : notes;
  if (selectedTag) {
    displayed = displayed.filter((n) => n.tags.includes(selectedTag));
  }

  return (
    <div className="space-y-6">
      <section
        aria-label="Garden metrics"
        className="grid grid-cols-2 lg:grid-cols-4 rounded-lg border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border"
      >
        <div className="p-4 space-y-1">
          <p className="text-xs text-muted-foreground">Total notes</p>
          <p className="text-2xl font-semibold tabular-nums">{notes.length}</p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-muted-foreground">Public</p>
          <p className="text-2xl font-semibold tabular-nums text-primary">{publicCount}</p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-muted-foreground">Tags</p>
          <p className="text-2xl font-semibold tabular-nums">{allTags.length}</p>
        </div>
        <div className="p-4 space-y-1">
          <p className="text-xs text-muted-foreground">Wiki-links</p>
          <p className="text-2xl font-semibold tabular-nums">{linksCount}</p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 max-w-md">
            <SearchQueryBar initialQuery={query} />
          </div>
          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={query ? `/dashboard?q=${encodeURIComponent(query)}` : '/dashboard'}
                className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                  !selectedTag
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                all
              </Link>
              {allTags.slice(0, 8).map((tag) => {
                const active = selectedTag === tag;
                const href = `/dashboard?tag=${encodeURIComponent(tag)}${
                  query ? `&q=${encodeURIComponent(query)}` : ''
                }`;
                return (
                  <Link
                    key={tag}
                    href={href}
                    className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    #{tag}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {fetchError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground"
          >
            {fetchError}
          </div>
        ) : displayed.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface-subtle px-5 py-10 text-center text-sm text-muted-foreground">
            {notes.length === 0
              ? 'No notes in Firestore yet. Create your first note above.'
              : 'No notes matched your current filter.'}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card divide-y divide-border">
            {displayed.map((note) => (
              <article key={note.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-base font-medium text-foreground truncate">
                      {note.title}
                    </h2>
                    <p className="text-xs font-mono text-muted-foreground tabular-nums">
                      {formatDate(note.createdAt)}
                      {note.linkedNotes.length > 0 && ` · ${note.linkedNotes.length} links`}
                    </p>
                  </div>
                  <NoteRowActions noteId={note.id} isPublic={note.isPublic} />
                </div>

                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed line-clamp-3">
                  {note.content}
                </p>

                {note.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {note.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-xs font-mono px-2 py-0.5 rounded bg-surface-subtle border border-border text-muted-foreground"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
