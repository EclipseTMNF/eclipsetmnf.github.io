import type { Metadata } from "next";
import { getData } from "@/lib/data";
import { PageTitle } from "@/components/ui";
import { PlayersTable, type PlayerRow } from "@/components/PlayersTable";

export const metadata: Metadata = { title: "Players" };

export default function PlayersPage() {
  const { players } = getData();
  const rows: PlayerRow[] = [...players.values()]
    .filter((p) => p.finishes > 0 || p.isMember)
    .map((p) => ({
      id: p.id,
      name: p.name,
      isMember: p.isMember,
      wrs: p.wrs,
      podiums: p.podiums,
      finishes: p.finishes,
      avgRank: p.results.length ? p.results.reduce((n, r) => n + r.rank, 0) / p.results.length : null,
      sources: [...new Set(p.identities.map((i) => i.provider))],
    }));
  return (
    <>
      <PageTitle eyebrow="Players" title={`${rows.length} players`}>
        Everyone with at least one record, with TMX and Dedimania accounts combined into one profile.
      </PageTitle>
      <PlayersTable rows={rows} />
    </>
  );
}
