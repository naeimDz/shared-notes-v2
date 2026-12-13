import Link from 'next/link';
import { splitWikiContent } from '../schema';

interface NoteContentProps {
  content: string;
  linkHref: (target: string) => string;
  className?: string;
  maxLines?: number;
}

/**
 * Renders note paragraphs with automatic RTL/LTR direction detection (`dir="auto"`)
 * and clickable `[[wiki-link]]` badges without shipping a parser to the client bundle.
 */
export function NoteContent({ content, linkHref, className = '', maxLines }: NoteContentProps) {
  const lines = content.split('\n');
  const visibleLines = maxLines ? lines.slice(0, maxLines) : lines;
  const truncated = Boolean(maxLines && lines.length > maxLines);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {visibleLines.map((line, lineIdx) => {
        if (line.trim().length === 0) {
          return <div key={lineIdx} className="h-2" aria-hidden="true" />;
        }

        const segments = splitWikiContent(line);
        return (
          <p key={lineIdx} dir="auto" className="leading-relaxed break-words">
            {segments.map((segment, segIdx) =>
              segment.type === 'link' ? (
                <Link
                  key={segIdx}
                  href={linkHref(segment.value)}
                  className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-primary/10 text-primary font-mono text-[0.85em] border border-primary/25 hover:bg-primary/20 transition-colors"
                >
                  [[{segment.value}]]
                </Link>
              ) : (
                <span key={segIdx}>{segment.value}</span>
              ),
            )}
          </p>
        );
      })}
      {truncated && <p className="text-xs font-mono text-muted-foreground">…</p>}
    </div>
  );
}
