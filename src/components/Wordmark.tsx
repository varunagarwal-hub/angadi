export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-2 select-none">
      <span className="font-display text-lg font-bold tracking-tight">Namma Angadi</span>
      {!compact && <span className="text-sm text-ink-2">Franchise expansion desk</span>}
    </span>
  );
}
