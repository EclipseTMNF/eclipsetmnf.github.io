import type { Metadata } from "next";
import { getData } from "@/lib/data";
import { PageTitle } from "@/components/ui";
import { TracksTable, type TrackRow } from "@/components/TracksTable";

export const metadata: Metadata = { title: "Tracks" };

export default function TracksPage() {
  const { tracks, players } = getData();
  const rows: TrackRow[] = tracks.map((t) => ({
    uid: t.uid,
    name: t.name,
    tmxId: t.tmxId,
    finishers: t.entries.length,
    memberWr: t.entries.some((e) => e.rank === 1 && players.get(e.profileId)?.isMember),
    top: t.entries.slice(0, 3).map((e) => {
      const p = players.get(e.profileId)!;
      return { profileId: p.id, name: p.name, isMember: p.isMember, rank: e.rank, time: e.time, source: e.source };
    }),
  }));
  return (
    <>
      <PageTitle eyebrow="Tracks" title={`All ${tracks.length} tracks`}>
        Top three on every track, merged across the TMX and Dedimania leaderboards (best time per player).
      </PageTitle>
      <TracksTable rows={rows} />
    </>
  );
}
