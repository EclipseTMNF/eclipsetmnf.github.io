import type { Metadata } from "next";
import Link from "next/link";
import { getData } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Eclipse Hunting", template: "%s · Eclipse Hunting" },
  description: "World record hunting progress for Eclipse.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { exportedAt } = getData();
  return (
    <html lang="en">
      <body className="font-sans text-slate-300 antialiased">
        <header className="sticky top-0 z-20 border-b border-line bg-ink/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-8 px-5 py-3">
            <Link href="/" className="flex items-center gap-2.5 font-semibold text-slate-50">
              <span aria-hidden className="relative inline-block h-6 w-6 rounded-full bg-ink shadow-[0_0_0_2px_var(--color-corona),0_0_14px_2px_rgb(245_179_66/0.55)]" />
              Eclipse Hunting
            </Link>
            <NavLinks />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 pb-10 text-xs text-slate-500">
          Data refreshed daily at 12:00 UTC · last export {formatDateTime(exportedAt)}
        </footer>
      </body>
    </html>
  );
}
