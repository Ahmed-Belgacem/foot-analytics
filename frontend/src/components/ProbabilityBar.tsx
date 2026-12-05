function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export default function ProbabilityBar({
  home,
  draw,
  away,
  height = "h-2",
}: {
  home: number;
  draw: number;
  away: number;
  height?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`Home win ${pct(home)}, draw ${pct(draw)}, away win ${pct(away)}`}
      className={`flex w-full overflow-hidden rounded-full bg-[var(--color-surface-light)] ${height}`}
    >
      <span
        style={{ width: `${home * 100}%` }}
        className="bg-[var(--color-brand)]"
      />
      <span style={{ width: `${draw * 100}%` }} className="bg-[var(--color-draw)]" />
      <span style={{ width: `${away * 100}%` }} className="bg-[var(--color-away)]" />
    </div>
  );
}
