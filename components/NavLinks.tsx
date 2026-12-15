"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Overview", match: (p: string) => p === "/" || p.startsWith("/projects") },
  { href: "/tracks/", label: "Tracks", match: (p: string) => p.startsWith("/tracks") },
  { href: "/players/", label: "Players", match: (p: string) => p.startsWith("/players") },
];

export function NavLinks() {
  const pathname = usePathname() ?? "/";
  return (
    <nav className="flex gap-1 text-sm">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-md px-3 py-1.5 transition-colors ${l.match(pathname) ? "bg-panel-2 text-slate-50" : "text-slate-400 hover:text-slate-100"}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
