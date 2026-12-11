export default function Loading() {
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 md:px-10 space-y-8">
      <div className="space-y-2">
        <div className="h-7 w-36 bg-muted animate-pulse rounded" />
        <div className="h-4 w-72 bg-muted animate-pulse rounded" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-lg border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="p-5 space-y-3">
            <div className="h-3 w-24 bg-muted animate-pulse rounded" />
            <div className="h-7 w-28 bg-muted animate-pulse rounded" />
            <div className="h-3 w-20 bg-muted animate-pulse rounded" />
          </div>
        ))}
      </div>
      <div className="h-48 w-full bg-muted/60 animate-pulse rounded-lg border border-border" />
    </div>
  );
}
