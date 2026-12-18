"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatTime } from "@/lib/format";
import { stripFormatting } from "@/lib/tmtext";
import type { Provider } from "@/lib/types";
import { TmName } from "./TmName";
import { MemberBadge, NoWrBadge, SourceTag, td, th } from "./ui";

export interface TrackRow {
  uid: string;
  name: string;
  tmxId: number;
  finishers: number;
  authorTime: number | null;
  /** the fastest time beats the author time, so it counts as a WR */
  hasWr: boolean;
  memberWr: boolean;
  top: { profileId: string; name: string; isMember: boolean; rank: number; time: number; source: Provider }[];
}

const podiumText: Record<number, string> = { 1: "text-gold", 2: "text-silver", 3: "text-bronze" };

export function TracksTable({ rows }: { rows: TrackRow[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "member" | "nonmember" | "empty">("all");
  const index = useMemo(
    () => rows.map((r) => [r, [r.name, ...r.top.map((t) => t.name)].map(stripFormatting).join(" ").toLowerCase()] as const),
    [rows],
  );
  const shown = index
    .filter(([r, text]) => text.includes(q.trim().toLowerCase()))
    .filter(([r]) => filter === "all" || (filter === "member" ? r.memberWr : filter === "nonmember" ? !r.memberWr && r.finishers > 0 : r.finishers === 0))
    .map(([r]) => r);

  return (
    <div className="rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tracks or players…"
          className="w-64 rounded-md border border-line bg-ink px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-corona focus:outline-none"
        />
        <div className="flex gap-1 text-xs">
          {([
            ["all", "All"],
            ["member", "Member WR"],
            ["nonmember", "WR to hunt"],
            ["empty", "No records"],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded-md px-2.5 py-1.5 ${filter === k ? "bg-panel-2 text-slate-50 ring-1 ring-line" : "text-slate-400 hover:text-slate-100"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-slate-500">{shown.length} tracks</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className={th}>Track</th>
              {[1, 2, 3].map((n) => (
                <th key={n} className={th}>{["1st", "2nd", "3rd"][n - 1]}</th>
              ))}
              <th className={`${th} text-right`}>Finishers</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.uid} className="border-b border-line/60 last:border-0 hover:bg-panel-2/60">
                <td className={`${td} whitespace-nowrap`}>
                  <Link href={`/tracks/${r.uid}/`} className="font-medium text-slate-100 hover:underline decoration-slate-500 underline-offset-4">
                    <TmName name={r.name} />
                  </Link>
                  {r.memberWr && <span className="ml-2 align-middle"><MemberBadge /></span>}
                  {!r.hasWr && r.finishers > 0 && r.authorTime != null && <span className="ml-2 align-middle"><NoWrBadge authorTime={r.authorTime} /></span>}
                </td>
                {[0, 1, 2].map((i) => {
                  const e = r.top[i];
                  return (
                    <td key={i} className={`${td} min-w-40`}>
                      {e ? (
                        <div>
                          <Link href={`/players/${e.profileId}/`} className="hover:underline decoration-slate-500 underline-offset-4">
                            <TmName name={e.name} />
                          </Link>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className={`tabular font-mono text-xs ${(r.hasWr || e.rank > 1 ? podiumText[e.rank] : null) ?? "text-slate-400"}`}>{formatTime(e.time)}</span>
                            <SourceTag source={e.source} />
                          </div>

                        </div>
                      ) : (
                        <span className="text-slate-600">–</span>
                      )}
                    </td>
                  );
                })}
                <td className={`${td} tabular text-right`}>{r.finishers}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No tracks match.</p>}
      </div>
    </div>
  );
}
