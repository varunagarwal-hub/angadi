export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-2 select-none">
      <span className="font-display text-lg font-bold tracking-tight">Shaakhe</span>
      {!compact && (
        <span className="font-kn text-sm text-ink-2" lang="kn">
          ಶಾಖೆ
        </span>
      )}
    </span>
  );
}
