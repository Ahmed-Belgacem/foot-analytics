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
    <div className="mb-6 border border-[var(--color-rule)] bg-[var(--color-surface)] p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{label}</p>
          <p className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular font-display text-2xl font-light tracking-[-0.03em]">
              {atMin ? "all" : `${value}%`}
            </span>
            <span className="text-xs text-[var(--color-text-dim)]">
              {filtered} of {total} games
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(min)}
          disabled={atMin}
          className="border border-[var(--color-rule)] px-3 py-1.5 text-xs lowercase text-[var(--color-text-dim)] transition-colors hover:border-[var(--color-brand)]/60 hover:text-[var(--color-brand-bright)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          reset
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
