import { Suspense } from 'react';
import Link from 'next/link';
import { LayoutGrid, List } from 'lucide-react';
import { getUpstreamAccessToken, requirePageUser } from '@/core/lib/server-auth';
import { formatDate } from '@/core/utils';
import { CopyPublicLinkButton } from '@/features/notes/components/copy-link-button';
import { EditableNoteCard } from '@/features/notes/components/editable-note-card';
import { NoteComposer } from '@/features/notes/components/note-composer';
import { NoteContent } from '@/features/notes/components/note-content';
import { SearchQueryBar } from '@/features/notes/components/search-query-bar';
import { getUserNotes } from '@/features/notes/repository';
import { searchNotes } from '@/features/notes/smart-finder';
import type { Note } from '@/features/notes/types';

function buildDashboardHref(options: { q?: string; tag?: string; view?: 'grid' | 'list' }): string {
  const params = new URLSearchParams();
  if (options.q) params.set('q', options.q);
  if (options.tag) params.set('tag', options.tag);
  if (options.view === 'list') params.set('view', 'list');
  const qs = params.toString();
  return qs ? `/dashboard?${qs}` : '/dashboard';
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; view?: string }>;
}) {
  const [user, params] = await Promise.all([requirePageUser('admin', 'user'), searchParams]);
  const query = params.q?.trim() ?? '';
  const selectedTag = params.tag?.trim() ?? '';
  const view: 'grid' | 'list' = params.view === 'list' ? 'list' : 'grid';

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 md:px-10 space-y-8">
      {/* Shell & composer stream immediately with 0ms Firestore wait for fast LCP */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Knowledge Garden</h1>
          <p className="text-sm text-muted-foreground">
            Server-streamed Firestore workspace for {user.email}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <CopyPublicLinkButton path={`/user/${user.id}`} />
          <Link
            href={`/user/${user.id}`}
            className="text-xs font-mono text-primary underline underline-offset-4"
          >
            Open Notebook (/user/{user.id.slice(0, 8)}…)
          </Link>
        </div>
      </header>

      <NoteComposer />

      <Suspense key={`${query}:${selectedTag}:${view}`} fallback={<NotesFeedSkeleton />}>
        <NotesFeedSection userId={user.id} query={query} selectedTag={selectedTag} view={view} />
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-44 bg-muted/50 animate-pulse rounded-lg border border-border" />
        <div className="h-44 bg-muted/50 animate-pulse rounded-lg border border-border" />
      </div>
    </div>
  );
}

async function NotesFeedSection({
  userId,
  query,
  selectedTag,
  view,
}: {
  userId: string;
  query: string;
  selectedTag: string;
  view: 'grid' | 'list';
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[240px] max-w-md">
            <SearchQueryBar initialQuery={query} />
          </div>

          <div className="flex items-center gap-2">
            {(query || selectedTag) && (
              <Link
                href={buildDashboardHref({ view })}
                className="text-xs font-mono text-primary underline underline-offset-4 mr-2"
              >
                Clear filters
              </Link>
            )}
            <div className="inline-flex rounded-md border border-border bg-card p-0.5">
              <Link
                href={buildDashboardHref({ q: query, tag: selectedTag, view: 'grid' })}
                aria-label="Grid view"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                  view === 'grid'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Grid
              </Link>
              <Link
                href={buildDashboardHref({ q: query, tag: selectedTag, view: 'list' })}
                aria-label="List view"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                  view === 'list'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </Link>
            </div>
          </div>
        </div>

        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={buildDashboardHref({ q: query, view })}
              className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                !selectedTag
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              all ({notes.length})
            </Link>
            {allTags.map((tag) => {
              const active = selectedTag === tag;
              return (
                <Link
                  key={tag}
                  href={buildDashboardHref({ q: query, tag, view })}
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
          <div
            className={
              view === 'grid'
                ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
                : 'rounded-lg border border-border bg-card divide-y divide-border'
            }
          >
            {displayed.map((note) => (
              <div
                key={note.id}
                className={view === 'grid' ? 'rounded-lg border border-border bg-card' : ''}
              >
                <EditableNoteCard note={note} formattedDate={formatDate(note.createdAt)}>
                  <NoteContent
                    content={note.content}
                    linkHref={(target) => buildDashboardHref({ q: target, view })}
                    maxLines={view === 'grid' ? 6 : 4}
                    className="text-sm text-muted-foreground"
                  />

                  {note.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {note.tags.map((tag) => (
                        <Link
                          key={tag}
                          href={buildDashboardHref({ q: query, tag, view })}
                          className="text-xs font-mono px-2 py-0.5 rounded bg-surface-subtle border border-border text-muted-foreground hover:text-foreground transition-colors"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  )}
                </EditableNoteCard>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
