import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-lg border border-border bg-card p-6 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-mono text-muted-foreground">404</p>
          <h1 className="text-lg font-semibold text-foreground">Page not found</h1>
          <p className="text-sm text-muted-foreground">
            The requested route does not exist or has been moved.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/">Return to workspace</Link>
        </Button>
      </div>
    </div>
  );
}
