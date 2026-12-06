"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/fixtures", label: "fixtures", prefixes: ["/fixtures", "/matches"] },
  { href: "/standings", label: "standings", prefixes: ["/standings", "/teams"] },
  { href: "/performance", label: "performance", prefixes: ["/performance"] },
  { href: "/goals", label: "goals & xg", prefixes: ["/goals"] },
];

export default function SiteNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="no-scrollbar -mx-1 flex h-9 w-full items-center gap-0.5 overflow-x-auto sm:mx-0 sm:h-10 sm:w-auto sm:overflow-visible"
    >
      {LINKS.map((link) => {
        const active = link.prefixes.some(
          (prefix) =>
            pathname === prefix || pathname.startsWith(`${prefix}/`)
        );
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex h-full items-center whitespace-nowrap px-3 text-[13px] lowercase tracking-[0.01em] transition-colors ${
              active
                ? "text-[var(--color-text)]"
                : "text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
            }`}
          >
            {link.label}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-3 bottom-1 h-px transition-colors ${
                active ? "bg-[var(--color-brand)]" : "bg-transparent"
              }`}
            />
          </Link>
        );
      })}
    </nav>
  );
}
