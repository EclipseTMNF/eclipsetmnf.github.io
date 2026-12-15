import Link from "next/link";
import { getData } from "@/lib/data";
import { formatDate, formatTime } from "@/lib/format";
import type { LeaderRow, ProjectStats } from "@/lib/types";
import { ActivityChart } from "./ActivityChart";
import { Card, PageTitle, PlayerLink, ProgressBar, RankBadge, SourceTag, Stat, TrackLink, td, th } from "./ui";

function Leaderboard({ rows, limit, empty }: { rows: LeaderRow[]; limit?: number; empty: string }) {
  const { players } = getData();
  if (rows.length === 0) return <p className="px-5 py-6 text-sm text-slate-400">{empty}</p>;
  const shown = limit ? rows.slice(0, limit) : rows;
  let rank = 0;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-line">
          <th className={`${th} w-14`}>#</th>
          <th className={th}>Player</th>
          <th className={`${th} text-right`}>WRs</th>
          <th className={`${th} hidden text-right sm:table-cell`}>Podiums</th>
          <th className={`${th} hidden text-right sm:table-cell`}>Finishes</th>
        </tr>
      </thead>
      <tbody>
        {shown.map((r, i) => {
          if (i === 0 || rows[i - 1].wrs !== r.wrs) rank = i + 1;
          const p = players.get(r.profileId)!;
          return (
            <tr key={r.profileId} className="border-b border-line/60 last:border-0 hover:bg-panel-2/60">
              <td className={td}>{r.wrs > 0 ? <RankBadge rank={rank} /> : <span className="text-slate-600">–</span>}</td>
              <td className={td}><PlayerLink id={p.id} name={p.name} isMember={p.isMember} /></td>
              <td className={`${td} tabular text-right font-semibold text-slate-50`}>{r.wrs}</td>
              <td className={`${td} tabular hidden text-right sm:table-cell`}>{r.podiums}</td>
              <td className={`${td} tabular hidden text-right sm:table-cell`}>{r.finishes}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ProjectOverview({ project }: { project: ProjectStats }) {
  const { players, trackByUid, projects } = getData();
  const memberCount = [...players.values()].filter((p) => p.isMember).length;
  const holders = project.leaderboard.filter((r) => r.wrs > 0).length;
  const totalRecords = project.trackUids.reduce((n, uid) => n + trackByUid.get(uid)!.entries.length, 0);
  const pct = project.totalTracks ? Math.round((project.memberWrs / project.totalTracks) * 1000) / 10 : 0;

  return (
    <>
      <PageTitle eyebrow={`Project · ${project.status.toLowerCase()}`} title={project.name}>
        {project.description ?? "Hunting world records across every track in the project."}
        {projects.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {projects.map((p) => (
              <Link key={p.slug} href={`/projects/${p.slug}/`} className={`rounded-md border px-2.5 py-1 ${p.slug === project.slug ? "border-corona text-corona" : "border-line hover:text-slate-100"}`}>
                {p.name}
              </Link>
            ))}
          </div>
        )}
      </PageTitle>

      <Card className="mb-6 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-400">Member world records</div>
            <div className="tabular mt-1 text-5xl font-bold text-slate-50">
              {project.memberWrs}
              <span className="text-2xl font-semibold text-slate-500"> / {project.totalTracks}</span>
            </div>
          </div>
          <div className="tabular text-right text-3xl font-semibold text-corona">{pct}%</div>
        </div>
        <div className="mt-4"><ProgressBar value={project.memberWrs} max={project.totalTracks} /></div>
        <p className="mt-3 text-xs text-slate-400">
          Only WRs held by profiles with the MEMBER role count towards the total.{" "}
          {memberCount === 0
            ? "No profiles currently have the MEMBER role, so the total is 0."
            : `${memberCount} member${memberCount === 1 ? "" : "s"} · members have a finish on ${project.memberFinishedTracks} tracks.`}
        </p>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Tracks" value={project.totalTracks} sub={`${project.tracksWithRecords} with at least one record`} />
        <Stat label="Players" value={project.leaderboard.length} sub={`${holders} hold at least one WR`} />
        <Stat label="Best times" value={totalRecords} sub="one per player per track" />
        <Stat
          label="WR source"
          value={<span>{project.wrsBySource.TMX}<span className="text-base text-slate-500"> TMX</span> · {project.wrsBySource.DEDIMANIA}<span className="text-base text-slate-500"> Dedi</span></span>}
          sub="leaderboard each WR comes from"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="Member WR leaderboard">
            <Leaderboard rows={project.memberLeaderboard} empty="No profiles have the MEMBER role yet." />
          </Card>
          <Card title="WR leaderboard (all players)" action={<Link href="/players/" className="text-xs text-corona hover:underline">All players →</Link>}>
            <Leaderboard rows={project.leaderboard.filter((r) => r.wrs > 0)} limit={25} empty="No records yet." />
          </Card>
        </div>
        <div className="space-y-6 lg:col-span-2">
          <Card title="Best times set per month">
            <ActivityChart data={project.activity} />
          </Card>
          <Card title="Latest best times">
            <ul className="divide-y divide-line/60 text-sm">
              {project.recentRecords.map(({ trackUid, entry }) => {
                const t = trackByUid.get(trackUid)!;
                const p = players.get(entry.profileId)!;
                return (
                  <li key={trackUid + entry.profileId} className="flex items-center gap-3 px-5 py-2.5">
                    <RankBadge rank={entry.rank} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate"><PlayerLink id={p.id} name={p.name} isMember={p.isMember} /></div>
                      <div className="truncate text-xs text-slate-500"><TrackLink uid={t.uid} name={t.name} /> · {formatDate(entry.drivenOn)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <SourceTag source={entry.source} />
                      <span className="tabular font-mono text-slate-100">{formatTime(entry.time)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
