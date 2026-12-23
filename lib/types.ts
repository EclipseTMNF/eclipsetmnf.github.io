export type Provider = "TMX" | "DEDIMANIA";
export type Role = "GUEST" | "MEMBER" | "ADMIN";

export interface RawProject {
  uid: string;
  name: string | null;
  slug: string;
  description: string | null;
  started_at: string | null;
  is_active: boolean | null;
  status: "ACTIVE" | "PAUSED" | "ENDED";
  map_count: number;
}
export interface RawMap {
  uid: string;
  tmx_id: number;
  name: string | null;
  tmx_author_id: number[] | null;
  author_time: number | null;
  author_login: string | null;
  last_updated: string | null;
}
export interface RawProjectMap { map_uid: string; project_slug: string }
export interface RawProfile {
  id: string;
  display_name: string;
  merged_into_id: string | null;
  created_at: string;
  role: Role | null;
}
export interface RawPlayerIdentity { provider: Provider; external_id: string; username: string | null; flagged: boolean }
export interface RawMatchedIdentity { provider: Provider; external_id: string; profile_id: string }
export interface RawRecord {
  map_uid: string;
  player_identity_id: string;
  leaderboard: Provider;
  time: number | null;
  driven_on: string | null;
}

/** One profile's best time on a map (across both leaderboards). */
export interface Entry {
  profileId: string;
  rank: number;
  time: number;
  drivenOn: string | null;
  source: Provider;
  /** username on the source leaderboard */
  sourceName: string | null;
  flagged: boolean;
}

export interface Track {
  uid: string;
  tmxId: number;
  name: string;
  number: number | null;
  authorTime: number | null;
  /** when this map's leaderboards were last fetched from TMX/Dedimania (Map.last_updated) */
  lastUpdated: string | null;
  /** true when the fastest time beats the author time (strictly), i.e. it counts as a world record */
  hasWr: boolean;
  projects: string[];
  entries: Entry[];
  /** every raw record on the map, including a profile's slower record on the other leaderboard */
  allRecords: (Entry & { isBest: boolean })[];
}

export interface Identity { provider: Provider; externalId: string; username: string | null; flagged: boolean }

export interface Player {
  id: string;
  name: string;
  role: Role;
  isMember: boolean;
  identities: Identity[];
  wrs: number;
  podiums: number;
  finishes: number;
  /** per-map results, sorted by track order */
  results: { trackUid: string; rank: number; time: number; gap: number; drivenOn: string | null; source: Provider }[];
}

export interface LeaderRow { profileId: string; wrs: number; podiums: number; finishes: number }

export interface ProjectStats {
  slug: string;
  name: string;
  description: string | null;
  status: string;
  startedAt: string | null;
  trackUids: string[];
  totalTracks: number;
  tracksWithRecords: number;
  memberWrs: number;
  memberFinishedTracks: number;
  wrsBySource: Record<Provider, number>;
  leaderboard: LeaderRow[];
  memberLeaderboard: LeaderRow[];
  recentRecords: { trackUid: string; entry: Entry }[];
  activity: { month: string; records: number }[];
}
