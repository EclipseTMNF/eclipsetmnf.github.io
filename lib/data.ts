import "server-only";
import fs from "node:fs";
import path from "node:path";
import type {
  Entry, Identity, LeaderRow, Player, ProjectStats, Provider, RawMap, RawMatchedIdentity,
  RawPlayerIdentity, RawProfile, RawProject, RawProjectMap, RawRecord, Track,
} from "./types";
import { stripFormatting } from "./tmtext";

const dataDir = path.join(process.cwd(), "data");
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8"));

const idKey = (provider: string, externalId: string) => `${provider}:${externalId}`;

/** "Z Kacky #-82" -> -82, "Z kacky #120" -> 120 */
function trackNumber(name: string): number | null {
  const m = name.match(/#\s*(-?\d+)/);
  return m ? Number(m[1]) : null;
}

function load() {
  const projects = read<RawProject[]>("raw/Project.json");
  const maps = read<RawMap[]>("raw/Map.json");
  const projectMaps = read<RawProjectMap[]>("raw/ProjectMap.json");
  const profiles = read<RawProfile[]>("raw/Profile.json");
  const identities = read<RawPlayerIdentity[]>("raw/PlayerIdentity.json");
  const matched = read<RawMatchedIdentity[]>("raw/MatchedIdentity.json");
  const records = read<RawRecord[]>("raw/Record.json");
  const meta = read<{ exportedAt: string }>("meta.json");

  // --- profiles (follow merges to the surviving profile) ---
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const canonical = (id: string): string => {
    let cur = id;
    for (let i = 0; i < 20; i++) {
      const next = profileById.get(cur)?.merged_into_id;
      if (!next) break;
      cur = next;
    }
    return cur;
  };

  const identityByKey = new Map(identities.map((i) => [idKey(i.provider, i.external_id), i]));
  const profileOfIdentity = new Map<string, string>();
  const identitiesOfProfile = new Map<string, Identity[]>();
  for (const m of matched) {
    const pid = canonical(m.profile_id);
    const key = idKey(m.provider, m.external_id);
    profileOfIdentity.set(key, pid);
    const ident = identityByKey.get(key);
    const list = identitiesOfProfile.get(pid) ?? [];
    list.push({ provider: m.provider, externalId: m.external_id, username: ident?.username ?? null, flagged: ident?.flagged ?? false });
    identitiesOfProfile.set(pid, list);
  }

  // --- tracks ---
  const projectsOfMap = new Map<string, string[]>();
  for (const pm of projectMaps) {
    projectsOfMap.set(pm.map_uid, [...(projectsOfMap.get(pm.map_uid) ?? []), pm.project_slug]);
  }
  const recordsByMap = new Map<string, RawRecord[]>();
  for (const r of records) {
    if (r.time == null) continue;
    recordsByMap.set(r.map_uid, [...(recordsByMap.get(r.map_uid) ?? []), r]);
  }

  const byTimeThenDate = (a: { time: number; drivenOn: string | null }, b: { time: number; drivenOn: string | null }) =>
    a.time - b.time || (a.drivenOn ?? "").localeCompare(b.drivenOn ?? "");

  const tracks: Track[] = maps.map((m) => {
    const name = (m.name ?? m.uid).trim();
    const raw = (recordsByMap.get(m.uid) ?? []).map((r) => {
      const key = idKey(r.leaderboard, r.player_identity_id);
      const ident = identityByKey.get(key);
      return {
        profileId: profileOfIdentity.get(key) ?? `unmatched-${r.leaderboard}-${r.player_identity_id}`,
        rank: 0,
        time: r.time as number,
        drivenOn: r.driven_on,
        source: r.leaderboard,
        sourceName: ident?.username ?? (r.leaderboard === "DEDIMANIA" ? r.player_identity_id : null),
        flagged: ident?.flagged ?? false,
      } satisfies Entry;
    });
    raw.sort(byTimeThenDate);
    // best per profile, ranked with ties sharing a rank
    const seen = new Set<string>();
    const entries: Entry[] = [];
    for (const e of raw) {
      if (seen.has(e.profileId)) continue;
      seen.add(e.profileId);
      entries.push({ ...e });
    }
    entries.forEach((e, i) => {
      e.rank = i > 0 && entries[i - 1].time === e.time ? entries[i - 1].rank : i + 1;
    });
    const rankOf = new Map(entries.map((e) => [e.profileId, e]));
    const allRecords = raw.map((e) => {
      const best = rankOf.get(e.profileId)!;
      const isBest = best.time === e.time && best.source === e.source && best.drivenOn === e.drivenOn;
      return { ...e, rank: best.rank, isBest };
    });
    return {
      uid: m.uid,
      tmxId: m.tmx_id,
      name,
      number: trackNumber(name),
      authorTime: m.author_time,
      lastUpdated: m.last_updated,
      // a #1 time only counts as a WR if it beats the author time (a tie doesn't count)
      hasWr: entries.length > 0 && (m.author_time == null || entries[0].time < m.author_time),
      projects: projectsOfMap.get(m.uid) ?? [],
      entries,
      allRecords,
    };
  });
  // release order (TMX upload id), matching the tracking spreadsheet
  tracks.sort((a, b) => a.tmxId - b.tmxId);
  const trackOrder = new Map(tracks.map((t, i) => [t.uid, i]));

  // --- players ---
  const players = new Map<string, Player>();
  const ensurePlayer = (pid: string): Player => {
    let p = players.get(pid);
    if (!p) {
      const prof = profileById.get(pid);
      const role = prof?.role ?? "GUEST";
      p = {
        id: pid,
        name: prof?.display_name ?? pid.replace(/^unmatched-[A-Z]+-/, ""),
        role,
        isMember: role === "MEMBER" || role === "ADMIN",
        identities: identitiesOfProfile.get(pid) ?? [],
        wrs: 0, podiums: 0, finishes: 0, results: [],
      };
      players.set(pid, p);
    }
    return p;
  };
  for (const prof of profiles) if (!prof.merged_into_id) ensurePlayer(prof.id);
  for (const t of tracks) {
    const wr = t.entries[0]?.time ?? 0;
    for (const e of t.entries) {
      const p = ensurePlayer(e.profileId);
      p.finishes++;
      if (e.rank === 1 && t.hasWr) p.wrs++;
      if (e.rank <= 3) p.podiums++;
      p.results.push({ trackUid: t.uid, rank: e.rank, time: e.time, gap: e.time - wr, drivenOn: e.drivenOn, source: e.source });
    }
  }
  for (const p of players.values()) p.results.sort((a, b) => trackOrder.get(a.trackUid)! - trackOrder.get(b.trackUid)!);

  // --- projects ---
  const leaderboardFor = (ts: Track[], filter: (p: Player) => boolean): LeaderRow[] => {
    const rows = new Map<string, LeaderRow>();
    for (const t of ts) {
      for (const e of t.entries) {
        const p = players.get(e.profileId)!;
        if (!filter(p)) continue;
        const row = rows.get(p.id) ?? { profileId: p.id, wrs: 0, podiums: 0, finishes: 0 };
        row.finishes++;
        if (e.rank === 1 && t.hasWr) row.wrs++;
        if (e.rank <= 3) row.podiums++;
        rows.set(p.id, row);
      }
    }
    return [...rows.values()].sort(
      (a, b) => b.wrs - a.wrs || b.podiums - a.podiums || b.finishes - a.finishes ||
        stripFormatting(players.get(a.profileId)!.name).localeCompare(stripFormatting(players.get(b.profileId)!.name)),
    );
  };

  const projectStats: ProjectStats[] = projects.map((proj) => {
    const ts = tracks.filter((t) => t.projects.includes(proj.slug));
    const isMember = (pid: string) => players.get(pid)?.isMember ?? false;
    const wrsBySource: Record<Provider, number> = { TMX: 0, DEDIMANIA: 0 };
    for (const t of ts) if (t.hasWr) wrsBySource[t.entries[0].source]++;
    const recent = ts
      .flatMap((t) => t.entries.map((entry) => ({ trackUid: t.uid, entry })))
      .filter((r) => r.entry.drivenOn)
      .sort((a, b) => b.entry.drivenOn!.localeCompare(a.entry.drivenOn!))
      .slice(0, 15);
    const months = new Map<string, number>();
    for (const t of ts) for (const e of t.entries) if (e.drivenOn) {
      const m = e.drivenOn.slice(0, 7);
      months.set(m, (months.get(m) ?? 0) + 1);
    }
    return {
      slug: proj.slug,
      name: proj.name ?? proj.slug,
      description: proj.description || null,
      status: proj.status,
      startedAt: proj.started_at,
      trackUids: ts.map((t) => t.uid),
      totalTracks: ts.length,
      tracksWithRecords: ts.filter((t) => t.entries.length > 0).length,
      // a WR counts for the project total only if a MEMBER holds it
      memberWrs: ts.filter((t) => t.hasWr && t.entries.some((e) => e.rank === 1 && isMember(e.profileId))).length,
      memberFinishedTracks: ts.filter((t) => t.entries.some((e) => isMember(e.profileId))).length,
      wrsBySource,
      leaderboard: leaderboardFor(ts, () => true),
      memberLeaderboard: leaderboardFor(ts, (p) => p.isMember),
      recentRecords: recent,
      activity: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, records]) => ({ month, records })),
    };
  });

  return {
    exportedAt: meta.exportedAt,
    tracks,
    trackByUid: new Map(tracks.map((t) => [t.uid, t])),
    players,
    projects: projectStats,
  };
}

let cache: ReturnType<typeof load> | null = null;
export function getData() {
  return (cache ??= load());
}
