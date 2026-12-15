import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getData } from "@/lib/data";
import { dediPlayerUrl, formatDate, formatGap, formatTime, tmxUserUrl } from "@/lib/format";
import { stripFormatting } from "@/lib/tmtext";
import { TmName } from "@/components/TmName";
import { Card, FlagBadge, MemberBadge, PageTitle, RankBadge, SourceTag, Stat, TrackLink, td, th } from "@/components/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  return [...getData().players.keys()].map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = getData().players.get(id);
  return { title: p ? stripFormatting(p.name) : "Player" };
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { players, trackByUid, tracks } = getData();
  const player = players.get(id);
  if (!player) notFound();

  const allPlayers = [...players.values()].sort((a, b) => b.wrs - a.wrs);
  const wrRank = player.wrs > 0 ? allPlayers.findIndex((p) => p.wrs === player.wrs) + 1 : null;
  const avgRank = player.results.length ? player.results.reduce((n, r) => n + r.rank, 0) / player.results.length : null;

  return (
    <>
      <PageTitle eyebrow={player.isMember ? "Member" : player.role === "ADMIN" ? "Admin" : "Player"} title={<span className="inline-flex items-center gap-3"><TmName name={player.name} />{player.isMember && <MemberBadge />}</span>}>
        <div className="flex flex-wrap gap-2 text-sm">
          {player.identities.map((i) => (
            <a
              key={i.provider + i.externalId}
              href={i.provider === "TMX" ? tmxUserUrl(i.externalId) : dediPlayerUrl(i.externalId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-2.5 py-1 hover:border-slate-500"
            >
              <SourceTag source={i.provider} />
              <TmName name={i.username ?? i.externalId} />
              {i.flagged && <FlagBadge />}
              <span className="text-slate-500">↗</span>
            </a>
          ))}
        </div>
      </PageTitle>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="World records" value={player.wrs} sub={wrRank ? `#${wrRank} by WRs` : "no WRs yet"} />
        <Stat label="Podiums" value={player.podiums} sub="top 3 finishes" />
        <Stat label="Tracks finished" value={player.finishes} sub={`of ${tracks.length} (${Math.round((player.finishes / tracks.length) * 100)}%)`} />
        <Stat label="Average rank" value={avgRank?.toFixed(1) ?? "–"} />
      </div>

      <Card title="Records">
        {player.results.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-400">No records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>Track</th>
                  <th className={`${th} w-14`}>Rank</th>
                  <th className={`${th} text-right`}>Time</th>
                  <th className={`${th} text-right`}>Gap to WR</th>
                  <th className={th}>Source</th>
                  <th className={`${th} text-right`}>Driven</th>
                </tr>
              </thead>
              <tbody>
                {player.results.map((r) => {
                  const t = trackByUid.get(r.trackUid)!;
                  return (
                    <tr key={r.trackUid} className="border-b border-line/60 last:border-0 hover:bg-panel-2/60">
                      <td className={`${td} whitespace-nowrap`}><TrackLink uid={t.uid} name={t.name} /></td>
                      <td className={td}><RankBadge rank={r.rank} /></td>
                      <td className={`${td} tabular text-right font-mono text-slate-100`}>{formatTime(r.time)}</td>
                      <td className={`${td} tabular text-right font-mono text-slate-500`}>{formatGap(r.gap)}</td>
                      <td className={td}><SourceTag source={r.source} /></td>
                      <td className={`${td} tabular whitespace-nowrap text-right text-slate-400`}>{formatDate(r.drivenOn)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
