"use client";

import { useEffect, useRef } from "react";

export interface DateInfo {
  date: string;
  count: number;
}

function parts(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return {
    weekday: d.toLocaleDateString("en-GB", { weekday: "short" }),
    day: d.toLocaleDateString("en-GB", { day: "numeric" }),
    month: d.toLocaleDateString("en-GB", { month: "short" }),
  };
}

export default function DateStrip({
  dates,
  selected,
  onSelect,
  today,
}: {
  dates: DateInfo[];
  selected: string;
  onSelect: (date: string) => void;
  today: string;
}) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: "smooth",
    });
  }, [selected]);

  if (!dates.length) return null;

  return (
    <div
      className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 py-1"
      role="group"
      aria-label="Match dates"
    >
      {dates.map((item) => {
        const p = parts(item.date);
        const active = item.date === selected;
        const isToday = item.date === today;
        return (
          <button
            key={item.date}
            ref={active ? activeRef : undefined}
            type="button"
            onClick={() => onSelect(item.date)}
            aria-pressed={active}
            className={`flex min-w-[3.9rem] shrink-0 flex-col items-center border px-2 py-1.5 text-center transition-colors ${
              active
                ? "border-[var(--color-brand)]/60 bg-[var(--color-brand)]/10 text-[var(--color-text)]"
                : "border-transparent text-[var(--color-text-dim)] hover:border-[var(--color-rule)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            <span
              className={`text-[9px] font-medium uppercase tracking-[0.16em] ${
                active
                  ? "text-[var(--color-brand-bright)]"
                  : isToday
                    ? "text-[var(--color-brand-bright)]"
                    : ""
              }`}
            >
              {isToday ? "Today" : p.weekday}
            </span>
            <span className="tabular text-base font-semibold leading-tight">
              {p.day}
            </span>
            <span
              className={`text-[9px] uppercase tracking-[0.12em] ${
                active ? "text-[var(--color-text-dim)]" : ""
              }`}
            >
              {p.month} · {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
