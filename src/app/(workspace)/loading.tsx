export default function WorkspaceLoading() {
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 md:px-10 space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-40 bg-muted animate-pulse rounded" />
        <div className="h-4 w-72 bg-muted animate-pulse rounded" />
      </div>
      <div className="h-44 w-full bg-muted/60 animate-pulse rounded-lg border border-border" />
    </div>
  );
}
