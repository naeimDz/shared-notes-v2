import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, ChevronLeft, ChevronRight, Link2 } from 'lucide-react';
import { formatDate } from '@/core/utils';
import { CopyPublicLinkButton } from '@/features/notes/components/copy-link-button';
import { NoteContent } from '@/features/notes/components/note-content';
import { SearchQueryBar } from '@/features/notes/components/search-query-bar';
import { getPublicNotesByAuthor } from '@/features/notes/repository';
import { searchNotes } from '@/features/notes/smart-finder';
import type { Note } from '@/features/notes/types';

const NOTES_PER_SPREAD = 2;

function isValidUid(uid: string): boolean {
  return uid.length > 0 && uid.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(uid);
}

function buildNotebookHref(
  uid: string,
  options: { q?: string; tag?: string; page?: number },
): string {
  const params = new URLSearchParams();
  if (options.q) params.set('q', options.q);
  if (options.tag) params.set('tag', options.tag);
  if (options.page && options.page > 1) params.set('page', String(options.page));
  const query = params.toString();
  return query ? `/user/${uid}?${query}` : `/user/${uid}`;
}

export default async function PublicNotebookPage({
  params,
  searchParams,
}: {
  params: Promise<{ uid: string }>;
  searchParams: Promise<{ q?: string; tag?: string; page?: string }>;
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

  const totalPages = Math.max(1, Math.ceil(displayed.length / NOTES_PER_SPREAD));
  const parsedPage = Number.parseInt(queryParams.page ?? '1', 10);
  const currentPage = Number.isNaN(parsedPage)
    ? 1
    : Math.min(Math.max(1, parsedPage), totalPages);
  const spreadStart = (currentPage - 1) * NOTES_PER_SPREAD;
  const spreadNotes = displayed.slice(spreadStart, spreadStart + NOTES_PER_SPREAD);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface-subtle">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-sm font-semibold tracking-tight">
              shared-notes
            </Link>
            <span className="text-xs font-mono text-muted-foreground hidden sm:inline">
              /user/{uid.slice(0, 8)}…
            </span>
          </div>
          <div className="flex items-center gap-3">
            <CopyPublicLinkButton path={`/user/${uid}`} />
            <Link
              href="/dashboard"
              className="text-xs font-mono text-muted-foreground hover:text-foreground"
            >
              Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <section className="text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary/10 text-primary border border-primary/25">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">The Open Notebook</h1>
            <p dir="rtl" className="text-sm text-muted-foreground">
              دفتر الأفكار المفتوح · {displayed.length} منشور
            </p>
          </div>

          <div className="pt-2">
            <SearchQueryBar
              initialQuery={q}
              placeholder="Search ideas or [[wiki-links]]..."
            />
          </div>

          {allTags.length > 0 && (
            <div className="rounded-lg border border-border bg-card p-3.5 text-left space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-mono">Topics ({allTags.length})</span>
                {(selectedTag || q) && (
                  <Link
                    href={buildNotebookHref(uid, {})}
                    className="font-mono text-primary underline underline-offset-4"
                  >
                    Reset filters
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Link
                  href={buildNotebookHref(uid, { q })}
                  className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                    !selectedTag
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  all
                </Link>
                {allTags.map((tag) => (
                  <Link
                    key={tag}
                    href={buildNotebookHref(uid, { q, tag })}
                    className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                      selectedTag === tag
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {loadError ? (
          <div
            role="alert"
            className="max-w-2xl mx-auto rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
          >
            {loadError}
          </div>
        ) : displayed.length === 0 ? (
          <div className="max-w-2xl mx-auto rounded-lg border border-border bg-surface-subtle px-5 py-12 text-center text-sm text-muted-foreground">
            No published notes matched your current view.
          </div>
        ) : (
          <section aria-label="Notebook spread" className="space-y-6">
            {/* Two-page editorial spread (server-paginated, ruled paper via CSS) */}
            <div className="relative rounded-xl border border-border bg-surface-subtle p-4 sm:p-6 shadow-sm">
              <div
                aria-hidden="true"
                className="hidden lg:block absolute inset-y-4 left-1/2 w-px -translate-x-1/2 bg-border"
              />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
                {[0, 1].map((slot) => {
                  const note = spreadNotes[slot];
                  const isLeft = slot === 0;

                  return (
                    <article
                      key={note?.id ?? `empty-${slot}`}
                      className="relative rounded-lg border border-border bg-card p-6 sm:p-8 min-h-[460px] flex flex-col justify-between"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(to bottom, transparent 0, transparent 31px, color-mix(in srgb, var(--border) 55%, transparent) 32px)',
                      }}
                    >
                      {note ? (
                        <>
                          <div className="space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono bg-primary text-primary-foreground tabular-nums">
                                {formatDate(note.createdAt)}
                              </span>
                              {note.linkedNotes.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-xs font-mono text-muted-foreground tabular-nums">
                                  <Link2 className="w-3.5 h-3.5 text-primary" />
                                  {note.linkedNotes.length} links
                                </span>
                              )}
                            </div>

                            <h2
                              dir="auto"
                              className="text-xl font-semibold tracking-tight text-foreground leading-snug"
                            >
                              {note.title}
                            </h2>

                            <NoteContent
                              content={note.content}
                              linkHref={(target) => buildNotebookHref(uid, { q: target, tag: selectedTag })}
                              className="text-sm sm:text-[15px] text-muted-foreground"
                            />
                          </div>

                          {note.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-6 mt-6 border-t border-border/60">
                              {note.tags.map((tag) => (
                                <Link
                                  key={tag}
                                  href={buildNotebookHref(uid, { q, tag })}
                                  className="px-2.5 py-0.5 rounded text-xs font-mono border border-border bg-surface-subtle text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  #{tag}
                                </Link>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground/70 gap-2 py-16">
                          <BookOpen className="w-8 h-8" />
                          <p dir="rtl" className="text-sm font-mono">
                            {isLeft ? 'لا توجد ملاحظات' : 'نهاية الصفحة'}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Notebook pages"
                className="flex flex-wrap items-center justify-between gap-4 pt-1"
              >
                {currentPage > 1 ? (
                  <Link
                    href={buildNotebookHref(uid, { q, tag: selectedTag, page: currentPage - 1 })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous spread
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-surface-subtle text-xs text-muted-foreground cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous spread
                  </span>
                )}

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {Array.from({ length: totalPages }, (_, idx) => {
                    const pageNum = idx + 1;
                    const active = pageNum === currentPage;
                    return (
                      <Link
                        key={pageNum}
                        href={buildNotebookHref(uid, { q, tag: selectedTag, page: pageNum })}
                        aria-current={active ? 'page' : undefined}
                        className={`w-8 h-8 inline-flex items-center justify-center rounded-md text-xs font-mono tabular-nums border transition-colors ${
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {pageNum}
                      </Link>
                    );
                  })}
                </div>

                {currentPage < totalPages ? (
                  <Link
                    href={buildNotebookHref(uid, { q, tag: selectedTag, page: currentPage + 1 })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent transition-colors"
                  >
                    Next spread
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-surface-subtle text-xs text-muted-foreground cursor-not-allowed"
                  >
                    Next spread
                    <ChevronRight className="w-4 h-4" />
                  </span>
                )}
              </nav>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
