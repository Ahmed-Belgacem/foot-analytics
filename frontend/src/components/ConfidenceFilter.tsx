"use client";

export default function ConfidenceFilter({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  filtered,
  total,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  filtered: number;
  total: number;
}) {
  const atMin = value <= min;

  return (
    <div className="card mb-6 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--color-text-dim)]">{label}</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold">{atMin ? "All" : `${value}%`}</span>
            <span className="text-sm text-[var(--color-text-dim)]">
              {filtered} of {total} games
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(min)}
          disabled={atMin}
          className="rounded border border-[var(--color-border)] px-3 py-1.5 text-xs transition-colors hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-[var(--color-brand)]"
        aria-label={label}
      />
    </div>
  );
}
