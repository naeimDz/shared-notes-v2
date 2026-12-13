import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CAPABILITIES = [
  {
    name: 'Wiki-Link Graph',
    detail: 'Parses [[note-links]] on write so connected ideas stay indexed without client overhead.',
  },
  {
    name: 'SmartNoteFinder',
    detail: 'Weighted title, tag, content, and subsequence scoring executed on the server.',
  },
  {
    name: 'Selective Publishing',
    detail: 'Private notes stay behind HMAC HttpOnly sessions; public notes render at /user/[uid].',
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface-subtle">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight">shared-notes</span>
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Dashboard
            </Link>
            <Button asChild size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-16 md:py-24 space-y-16">
        <section className="space-y-5 max-w-2xl">
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
            Digital Knowledge Garden
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            Organize connected notes with <span className="font-mono text-foreground">[[wiki-links]]</span>,
            ranked search, and selective public notebooks backed by Firebase and Server-First
            Next.js App Router boundaries.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button asChild className="gap-2">
              <Link href="/login">
                Open workspace <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">Go to dashboard</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="capabilities-heading" className="space-y-4">
          <h2 id="capabilities-heading" className="text-sm font-medium text-foreground">
            Core capabilities
          </h2>
          <div className="rounded-lg border border-border bg-card divide-y divide-border">
            {CAPABILITIES.map((item) => (
              <div
                key={item.name}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
              >
                <span className="text-sm font-medium text-foreground shrink-0 sm:w-48">
                  {item.name}
                </span>
                <p className="text-sm text-muted-foreground flex-1">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
