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
            className={`flex min-w-[3.9rem] shrink-0 flex-col items-center rounded-md px-2 py-1.5 text-center transition-colors ${
              active
                ? "bg-[var(--color-btn)] text-[var(--color-btn-text)]"
                : "text-[var(--color-text-dim)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            <span
              className={`text-[9px] font-bold uppercase tracking-wider ${
                active
                  ? "text-[var(--color-btn-text)]/60"
                  : isToday
                    ? "text-[var(--color-brand)]"
                    : ""
              }`}
            >
              {isToday ? "Today" : p.weekday}
            </span>
            <span className="tabular text-base font-semibold leading-tight">
              {p.day}
            </span>
            <span
              className={`text-[9px] uppercase tracking-wide ${
                active ? "text-[var(--color-btn-text)]/60" : ""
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
