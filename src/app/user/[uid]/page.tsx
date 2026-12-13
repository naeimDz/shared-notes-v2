import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDate } from '@/core/utils';
import { SearchQueryBar } from '@/features/notes/components/search-query-bar';
import { getPublicNotesByAuthor } from '@/features/notes/repository';
import { searchNotes } from '@/features/notes/smart-finder';
import type { Note } from '@/features/notes/types';

function isValidUid(uid: string): boolean {
  return uid.length > 0 && uid.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(uid);
}

export default async function PublicNotebookPage({
  params,
  searchParams,
}: {
  params: Promise<{ uid: string }>;
  searchParams: Promise<{ q?: string; tag?: string }>;
}) {
  const [{ uid }, queryParams] = await Promise.all([params, searchParams]);

  if (!isValidUid(uid)) {
    notFound();
  }

  let notes: Note[] = [];
  let loadError: string | null = null;

  try {
    notes = await getPublicNotesByAuthor(uid);
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Unable to load public notebook.';
  }

  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags))).sort();
  const q = queryParams.q?.trim() ?? '';
  const selectedTag = queryParams.tag?.trim() ?? '';

  let displayed = q ? searchNotes(notes, q).map((r) => r.note) : notes;
  if (selectedTag) {
    displayed = displayed.filter((n) => n.tags.includes(selectedTag));
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface-subtle">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold tracking-tight">
            shared-notes
          </Link>
          <Link
            href="/dashboard"
            className="text-xs font-mono text-muted-foreground hover:text-foreground"
          >
            Workspace
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        <section className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-mono text-muted-foreground">Open Notebook · {uid}</p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Published Notes
          </h1>
          <p className="text-sm text-muted-foreground">
            Server-rendered public knowledge notes from this garden.
          </p>
        </section>

        <div className="space-y-4">
          <div className="max-w-md">
            <SearchQueryBar initialQuery={q} placeholder="Search published notes..." />
          </div>

          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <Link
                href={`/user/${uid}`}
                className={`px-2.5 py-1 rounded text-xs font-mono border ${
                  !selectedTag
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground'
                }`}
              >
                all
              </Link>
              {allTags.map((tag) => (
                <Link
                  key={tag}
                  href={`/user/${uid}?tag=${encodeURIComponent(tag)}`}
                  className={`px-2.5 py-1 rounded text-xs font-mono border ${
                    selectedTag === tag
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground'
                  }`}
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </div>

        {loadError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
          >
            {loadError}
          </div>
        ) : displayed.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface-subtle px-5 py-10 text-center text-sm text-muted-foreground">
            No public notes published for this notebook yet.
          </div>
        ) : (
          <div className="space-y-4">
            {displayed.map((note) => (
              <article
                key={note.id}
                className="rounded-lg border border-border bg-card p-6 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-medium text-foreground">{note.title}</h2>
                  <span className="text-xs font-mono text-muted-foreground tabular-nums">
                    {formatDate(note.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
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
      </main>
    </div>
  );
}
