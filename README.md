# Eclipse Hunting

A static site (Next.js + React + Tailwind) that tracks world-record hunting progress, built from the Eclipse Hunting Supabase database and hosted on GitHub Pages.

## How the data flows

```
Supabase ──(scripts/export-data.mjs, daily 12:00 UTC)──► data/raw/*.json ──(next build)──► out/ ──► GitHub Pages
```

- `scripts/export-data.mjs` reads every table through Supabase's REST API and writes `data/raw/<Table>.json` plus `data/meta.json`.
- `lib/data.ts` turns the raw tables into tracks, players and project stats when the site is built. The browser never talks to Supabase.
- `.github/workflows/deploy.yml` runs every day at 12:00 UTC (and on manual dispatch): export → commit the snapshot if it changed → build → deploy. A push to `main` rebuilds from the committed snapshot without exporting.
- A manual run with a `map_uid` input first runs `update_single_map.py`, which re-fetches that map's TMX and Dedimania top 10s into Supabase, then exports and deploys. Map updates run straight away; the export/build/deploy part runs one at a time, so a deploy always includes every map update that finished before it started.

  Try it locally without writing anything: `pip install -r requirements.txt`, then `python update_single_map.py <map_uid> --dry-run` (reads `SUPABASE_URL` / `SUPABASE_SECRET_KEY` from `.env`).

## Rules used

- A player's result on a track is their best time across **TMX and Dedimania**. Leaderboard identities are linked to a profile through `MatchedIdentity`, and merged profiles (`merged_into_id`) are followed.
- WR = rank 1 on the merged leaderboard (equal times share a rank).
- The **project WR total** counts only tracks whose WR is held by a profile with role `MEMBER`. The player leaderboards show everyone, with a member-only table alongside.

## Setup on GitHub

1. Push this repo to GitHub with `main` as the default branch.
2. **Settings → Pages → Source:** choose *GitHub Actions*.
3. **Settings → Secrets and variables → Actions**, and add:
   - `SUPABASE_URL`: `https://cguebwbjgyagoerlvkti.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY`: a secret key (`sb_secret_…`) or the legacy `service_role` key from Supabase → Project Settings → API Keys. You need one of these because every table has RLS enabled and no public read policies.
4. **Actions → "Export data & deploy site" → Run workflow** to do the first export and deploy.
5. Optional: the **Refresh leaderboard** button on track pages. Deploy `cloudflare/refresh-worker.js` as a Cloudflare Worker (the variables it needs are listed at the top of the file). Then add its URL as the repository **variable** `REFRESH_URL` (Settings → Secrets and variables → Actions → Variables). The button only appears in builds where `REFRESH_URL` is set.

## Local development

```bash
npm install
npm run dev                # http://localhost:3000, uses the committed data/ snapshot
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npm run export-data   # refresh data/ locally
npm run build              # static export into out/
```
