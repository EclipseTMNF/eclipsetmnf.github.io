"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { stripFormatting } from "@/lib/tmtext";
import type { Provider } from "@/lib/types";
import { TmName } from "./TmName";
import { MemberBadge, SourceTag, td, th } from "./ui";

export interface PlayerRow {
  id: string;
  name: string;
  isMember: boolean;
  wrs: number;
  podiums: number;
  finishes: number;
  avgRank: number | null;
  sources: Provider[];
}

type SortKey = "wrs" | "podiums" | "finishes" | "avgRank" | "name";

export function PlayersTable({ rows }: { rows: PlayerRow[] }) {
  const [q, setQ] = useState("");
  const [membersOnly, setMembersOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("wrs");
  const plain = useMemo(() => new Map(rows.map((r) => [r.id, stripFormatting(r.name)])), [rows]);

  const shown = rows
    .filter((r) => plain.get(r.id)!.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((r) => !membersOnly || r.isMember)
    .sort((a, b) => {
      const byName = plain.get(a.id)!.localeCompare(plain.get(b.id)!);
      if (sort === "name") return byName;
      if (sort === "avgRank") return (a.avgRank ?? 99) - (b.avgRank ?? 99) || byName;
      return b[sort] - a[sort] || b.wrs - a.wrs || b.podiums - a.podiums || b.finishes - a.finishes || byName;
    });

  const header = (key: SortKey, label: string, right = true) => (
    <th className={`${th} ${right ? "text-right" : ""}`}>
      <button onClick={() => setSort(key)} className={`uppercase tracking-wider hover:text-slate-100 ${sort === key ? "text-corona" : ""}`}>
        {label}{sort === key ? " ↓" : ""}
      </button>
    </th>
  );

  return (
    <div className="rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search players…"
          className="w-64 rounded-md border border-line bg-ink px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-corona focus:outline-none"
        />
        <label className="flex items-center gap-2 text-xs text-slate-400">
          <input type="checkbox" checked={membersOnly} onChange={(e) => setMembersOnly(e.target.checked)} className="accent-[var(--color-corona)]" />
          Members only
        </label>
        <span className="ml-auto text-xs text-slate-500">{shown.length} players</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {header("name", "Player", false)}
              <th className={th}>Accounts</th>
              {header("wrs", "WRs")}
              {header("podiums", "Podiums")}
              {header("finishes", "Finishes")}
              {header("avgRank", "Avg rank")}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-panel-2/60">
                <td className={td}>
                  <span className="inline-flex items-center gap-2">
                    <Link href={`/players/${r.id}/`} className="hover:underline decoration-slate-500 underline-offset-4">
                      <TmName name={r.name} />
                    </Link>
                    {r.isMember && <MemberBadge />}
                  </span>
                </td>
                <td className={td}><span className="inline-flex gap-1">{r.sources.map((s) => <SourceTag key={s} source={s} />)}</span></td>
                <td className={`${td} tabular text-right font-semibold text-slate-50`}>{r.wrs}</td>
                <td className={`${td} tabular text-right`}>{r.podiums}</td>
                <td className={`${td} tabular text-right`}>{r.finishes}</td>
                <td className={`${td} tabular text-right text-slate-400`}>{r.avgRank?.toFixed(1) ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No players match.</p>}
      </div>
    </div>
  );
}
