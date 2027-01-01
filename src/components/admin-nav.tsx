"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin/people", label: "People" },
  { href: "/admin/import", label: "Import / export" },
  { href: "/admin/access", label: "Access" },
  { href: "/admin/log", label: "Change log" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Site management" className="no-print -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:px-0">
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined} className="chip lg:justify-start lg:rounded-lg">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}