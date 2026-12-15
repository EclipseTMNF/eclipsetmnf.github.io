// Reads the Eclipse Hunting Supabase tables and writes them to data/raw/*.json.
// Run daily by .github/workflows/deploy.yml; also runnable locally:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run export-data
// The tables have RLS enabled with no public policies, so a secret/service-role key is required.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  process.exit(1);
}

// table -> columns to order by (primary key), so output is stable and diffs stay small
const TABLES = {
  Project: ["uid"],
  Map: ["uid"],
  ProjectMap: ["project_slug", "map_uid"],
  Profile: ["id"],
  PlayerIdentity: ["provider", "external_id"],
  MatchedIdentity: ["provider", "external_id", "profile_id"],
  Record: ["map_uid", "leaderboard", "player_identity_id"],
};
const PAGE = 1000;

const headers = { apikey: key, Accept: "application/json" };
// Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys do not.
if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;

async function fetchAll(table, order) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const qs = `select=*&order=${order.map((c) => `${c}.asc`).join(",")}`;
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?${qs}`, {
      headers: { ...headers, Range: `${from}-${from + PAGE - 1}`, "Range-Unit": "items" },
    });
    if (!res.ok) throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

const outDir = path.join(process.cwd(), "data", "raw");
await mkdir(outDir, { recursive: true });
for (const [table, order] of Object.entries(TABLES)) {
  const rows = await fetchAll(table, order);
  await writeFile(path.join(outDir, `${table}.json`), JSON.stringify(rows, null, 1) + "\n");
  console.log(`${table}: ${rows.length} rows`);
}
await writeFile(
  path.join(process.cwd(), "data", "meta.json"),
  JSON.stringify({ exportedAt: new Date().toISOString() }, null, 2) + "\n",
);
console.log("Export complete.");
