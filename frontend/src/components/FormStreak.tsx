interface Props {
  results: string[];
}

const COLORS: Record<string, string> = {
  W: "bg-[var(--color-brand)] text-white",
  D: "bg-white/15 text-[var(--color-text)]",
  L: "bg-[var(--color-surface-light)] text-[var(--color-text-dim)] ring-1 ring-white/10",
};

export default function FormStreak({ results }: Props) {
  return (
    <div className="flex items-center gap-1">
      {results.map((r, i) => (
        <span
          key={i}
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
            COLORS[r] ?? "bg-[var(--color-surface-light)] text-[var(--color-text-dim)]"
          }`}
          title={r}
        >
          {r}
        </span>
      ))}
    </div>
  );
}