"use client";

import { useEffect } from "react";

const STORAGE_KEY = "foot-theme";

export default function ThemeToggle() {
  useEffect(() => {
    const root = document.documentElement;
    const button = document.getElementById("theme-toggle");
    if (!button) return;

    const sync = () => {
      button.setAttribute(
        "aria-pressed",
        String(root.dataset.theme === "dark")
      );
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    root.style.colorScheme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage can be unavailable in private mode; the toggle still works */
    }
  }

  return (
    <button
      id="theme-toggle"
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      aria-pressed="false"
      title="Toggle dark mode"
      className="ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-rule)] text-[var(--color-text-dim)] transition-colors hover:border-[var(--color-text)] hover:text-[var(--color-text)]"
    >
      {/* Moon: shown in light mode, switches to dark. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 dark:hidden"
      >
        <path d="M20.4 14.2A8.5 8.5 0 1 1 9.8 3.6a7 7 0 0 0 10.6 10.6Z" />
      </svg>

      {/* Sun: shown in dark mode, switches to light. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        className="hidden h-4 w-4 dark:block"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
      </svg>
    </button>
  );
}
