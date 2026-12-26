/** Placeholder blocks while data loads. */
export default function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      <div className="skeleton h-8 w-1/2" />
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-24" />)}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
