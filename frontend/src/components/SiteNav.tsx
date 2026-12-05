"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/fixtures", label: "Fixtures", prefixes: ["/fixtures", "/matches"] },
  { href: "/standings", label: "Standings", prefixes: ["/standings", "/teams"] },
  { href: "/performance", label: "Performance", prefixes: ["/performance"] },
  { href: "/goals", label: "Goals & xG", prefixes: ["/goals"] },
];

export default function SiteNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="no-scrollbar -mr-2 flex h-16 items-stretch gap-1 overflow-x-auto pl-2"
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
            className={`flex items-center whitespace-nowrap border-b-2 px-3 text-[13px] font-medium transition-colors ${
              active
                ? "border-[var(--color-brand)] text-[var(--color-text)]"
                : "border-transparent text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
