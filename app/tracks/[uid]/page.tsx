import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getData } from "@/lib/data";
import { formatDate, formatDateTime, formatGap, formatTime, tmxTrackUrl } from "@/lib/format";
import { stripFormatting } from "@/lib/tmtext";
import { RefreshButton } from "@/components/RefreshButton";
import { TmName } from "@/components/TmName";
import { Card, FlagBadge, PageTitle, PlayerLink, RankBadge, SourceTag, Stat, td, th } from "@/components/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  return getData().tracks.map((t) => ({ uid: t.uid }));
}

export async function generateMetadata({ params }: { params: Promise<{ uid: string }> }): Promise<Metadata> {
  const { uid } = await params;
  const t = getData().trackByUid.get(uid);
  return { title: t ? stripFormatting(t.name) : "Track" };
}

export default async function TrackPage({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  const { trackByUid, tracks, players, exportedAt } = getData();
  const track = trackByUid.get(uid);
  if (!track) notFound();
  const idx = tracks.indexOf(track);
  const prev = tracks[idx - 1];
  const next = tracks[idx + 1];
  const wr = track.entries[0];
  const wrHolder = wr && players.get(wr.profileId)!;
  const extra = track.allRecords.filter((r) => !r.isBest);

  return (
    <>
      <div className="mb-4 flex justify-between text-sm text-slate-400">
        {prev ? <Link href={`/tracks/${prev.uid}/`} className="hover:text-slate-100">← <TmName name={prev.name} plain /></Link> : <span />}
        {next ? <Link href={`/tracks/${next.uid}/`} className="hover:text-slate-100"><TmName name={next.name} plain /> →</Link> : <span />}
      </div>
      <PageTitle eyebrow="Track" title={<TmName name={track.name} />}>
        <a href={tmxTrackUrl(track.tmxId)} target="_blank" rel="noreferrer" className="text-sm text-corona hover:underline">
          View on TMX ↗
        </a>
        <span className="ml-3 font-mono text-xs text-slate-500">{track.uid}</span>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <RefreshButton mapUid={track.uid} exportedAt={exportedAt} />
          <span className="text-xs text-slate-500">{track.lastUpdated ? `Last updated ${formatDateTime(track.lastUpdated)}` : "Not updated yet"}</span>
        </div>
      </PageTitle>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label={track.hasWr || !wr ? "World record" : "Best time (not a WR)"} value={<span className="font-mono">{formatTime(wr?.time)}</span>} sub={wrHolder ? <PlayerLink id={wrHolder.id} name={wrHolder.name} isMember={wrHolder.isMember} /> : "unclaimed"} />
        <Stat label="Author time" value={<span className="font-mono">{formatTime(track.authorTime)}</span>} sub={wr && track.authorTime ? (track.hasWr ? "WR beats author time" : (wr.time === track.authorTime ? "Best time only ties author time, so no WR yet" : `Best time is +${formatTime(wr.time - track.authorTime)} off, so no WR yet`)) : undefined} />
        <Stat label="Finishers" value={track.entries.length} sub="unique players" />
        <Stat label={track.hasWr || !wr ? "WR set" : "Best time set"} value={<span className="text-xl">{formatDate(wr?.drivenOn)}</span>} sub={wr && <SourceTag source={wr.source} />} />
      </div>

      <Card title="Leaderboard">
        {track.entries.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-400">Nobody has a record on this track yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={`${th} w-14`}>#</th>
                  <th className={th}>Player</th>
                  <th className={`${th} text-right`}>Time</th>
                  <th className={`${th} text-right`}>Gap</th>
                  <th className={th}>Source</th>
                  <th className={`${th} text-right`}>Driven</th>
                </tr>
              </thead>
              <tbody>
                {track.entries.map((e) => {
                  const p = players.get(e.profileId)!;
                  return (
                    <tr key={e.profileId} className="border-b border-line/60 last:border-0 hover:bg-panel-2/60">
                      <td className={td}><RankBadge rank={e.rank} /></td>
                      <td className={td}>
                        <PlayerLink id={p.id} name={p.name} isMember={p.isMember} />
                        {e.flagged && <span className="ml-2"><FlagBadge /></span>}
                      </td>
                      <td className={`${td} tabular text-right font-mono text-slate-100`}>{formatTime(e.time)}</td>
                      <td className={`${td} tabular text-right font-mono text-slate-500`}>{formatGap(e.time - wr.time)}</td>
                      <td className={td}>
                        <span className="inline-flex items-center gap-2">
                          <SourceTag source={e.source} />
                          {e.sourceName && stripFormatting(e.sourceName) !== stripFormatting(p.name) && (
                            <span className="text-xs text-slate-500">as <TmName name={e.sourceName} plain /></span>
                          )}
                        </span>
                      </td>
                      <td className={`${td} tabular whitespace-nowrap text-right text-slate-400`}>{formatDate(e.drivenOn)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {extra.length > 0 && (
        <details className="mt-6 rounded-xl border border-line bg-panel">
          <summary className="cursor-pointer px-5 py-3 text-sm text-slate-400 hover:text-slate-200">
            {extra.length} slower record{extra.length === 1 ? "" : "s"} from the other leaderboard (not counted)
          </summary>
          <ul className="divide-y divide-line/60 border-t border-line text-sm">
            {extra.map((r) => {
              const p = players.get(r.profileId)!;
              return (
                <li key={r.profileId + r.source} className="flex items-center gap-3 px-5 py-2">
                  <PlayerLink id={p.id} name={p.name} />
                  <SourceTag source={r.source} />
                  <span className="tabular ml-auto font-mono text-slate-400">{formatTime(r.time)}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </>
  );
}
