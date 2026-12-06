"use client";

import { useEffect, useState } from "react";
import { crestForTeam } from "@/lib/teamLogos";

export function teamInitials(name: string): string {
  const words = name
    .replace(/[^A-Za-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const SIZES = {
  sm: "h-6 w-6 text-[9px]",
  md: "h-8 w-8 text-[11px]",
  lg: "h-12 w-12 text-sm",
  xl: "h-16 w-16 text-base",
} as const;

export default function TeamBadge({
  name,
  size = "md",
}: {
  name: string;
  size?: keyof typeof SIZES;
}) {
  const crest = crestForTeam(name);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [name]);

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${
        SIZES[size]
      } ${
        crest && !failed
          ? ""
          : "bg-[var(--color-surface-light)] font-bold tracking-wide text-[var(--color-brand-bright)] ring-1 ring-white/10"
      }`}
    >
      {crest && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- 250px local PNGs; no optimizer needed
        <img
          src={crest}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
        />
      ) : (
        teamInitials(name)
      )}
    </span>
  );
}
