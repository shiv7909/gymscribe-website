export default function Loading() {
  return (
    <div role="status" className="animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="mb-8 h-9 w-48 rounded-full bg-surface" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-32 rounded-card bg-panel" />)}
      </div>
      <div className="mt-4 h-72 rounded-card bg-panel" />
    </div>
  );
}
