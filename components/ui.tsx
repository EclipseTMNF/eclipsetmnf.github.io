import { formatTime } from "@/lib/format";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Provider } from "@/lib/types";
import { TmName } from "./TmName";

export function Card({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-panel ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold tracking-wide text-slate-200">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-panel px-5 py-4">
      <div className="text-xs uppercase tracking-wider text-slate-400">{label}</div>
      <div className="tabular mt-1 text-2xl font-semibold text-slate-50">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max ? (value / max) * 100 : 0;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-panel-2" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className="h-full rounded-full bg-corona" style={{ width: `${pct}%` }} />
    </div>
  );
}

const rankStyle: Record<number, string> = {
  1: "bg-gold/15 text-gold ring-gold/40",
  2: "bg-silver/10 text-silver ring-silver/30",
  3: "bg-bronze/15 text-bronze ring-bronze/40",
};
export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className={`tabular inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-xs font-semibold ring-1 ring-inset ${rankStyle[rank] ?? "text-slate-400 ring-line"}`}>
      {rank}
    </span>
  );
}

export function SourceTag({ source }: { source: Provider }) {
  return (
    <span
      title={source === "TMX" ? "TrackMania Exchange leaderboard" : "Dedimania leaderboard"}
      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wider ${source === "TMX" ? "bg-sky-500/10 text-sky-300" : "bg-violet-500/10 text-violet-300"}`}
    >
      {source === "TMX" ? "TMX" : "DEDI"}
    </span>
  );
}

export function MemberBadge() {
  return <span className="rounded bg-corona/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-corona">MEMBER</span>;
}

export function NoWrBadge({ authorTime }: { authorTime: number }) {
  return (
    <span
      title={`No world record yet: the fastest time doesn't beat the author time (${formatTime(authorTime)})`}
      className="rounded bg-slate-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-slate-300"
    >
      AT UNBEATEN
    </span>
  );
}

export function FlagBadge() {
  return <span title="This leaderboard identity is flagged" className="rounded bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-red-300">FLAGGED</span>;
}

export function PlayerLink({ id, name, isMember }: { id: string; name: string; isMember?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Link href={`/players/${id}/`} className="hover:underline decoration-slate-500 underline-offset-4">
        <TmName name={name} />
      </Link>
      {isMember && <MemberBadge />}
    </span>
  );
}

export function TrackLink({ uid, name }: { uid: string; name: string }) {
  return (
    <Link href={`/tracks/${uid}/`} className="hover:underline decoration-slate-500 underline-offset-4">
      <TmName name={name} />
    </Link>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8">
      {eyebrow && <div className="text-xs font-semibold uppercase tracking-[0.2em] text-corona">{eyebrow}</div>}
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-50">{title}</h1>
      {children && <div className="mt-2 text-slate-400">{children}</div>}
    </div>
  );
}

export const th = "px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-slate-400";
export const td = "px-4 py-2";
