// Cloudflare Worker behind the site's "Refresh leaderboard" button.
// Paste into a Worker (Workers & Pages → Create → Worker → Edit code) and set these in
// Settings → Variables and Secrets:
//   GITHUB_TOKEN      (Secret) fine-grained token for the repo with "Actions: Read and write"
//   GITHUB_REPO       e.g. your-user/eclipse-website
//   WORKFLOW_FILE     deploy.yml
//   ALLOWED_ORIGIN    e.g. https://your-user.github.io   (no path, no trailing slash)
//   COOLDOWN_MINUTES  optional, default 10: minimum time between refreshes of the same map
//   MAX_ACTIVE_RUNS   optional, default 5: refuse new refreshes while this many are queued/running
//
// GET  /?map_uid=<uid>   → { run: <latest refresh of that map or null> }
// POST /  {"map_uid": "<uid>"} → starts the workflow with that map_uid input
//
// The workflow names each run "Refresh map <uid>" (run-name in deploy.yml); that is how runs
// are matched to maps here.

const MAP_UID = /^[A-Za-z0-9_]{20,32}$/;

export default {
  async fetch(req, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    };
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const gh = (path, init = {}) =>
      fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${env.WORKFLOW_FILE}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "eclipse-refresh-worker",
          "Content-Type": "application/json",
        },
      });

    // Recent manually started runs (the button's runs, plus any started from the Actions tab)
    async function recentRuns() {
      const res = await gh("/runs?event=workflow_dispatch&per_page=50");
      if (!res.ok) throw new Error(`GitHub responded ${res.status}`);
      return (await res.json()).workflow_runs;
    }
    const summarize = (run) =>
      run && {
        status: run.status, // queued | in_progress | completed (also waiting/pending/requested)
        conclusion: run.conclusion, // success | failure | cancelled | ... once completed
        createdAt: run.created_at,
        updatedAt: run.updated_at,
        url: run.html_url,
      };
    const runForMap = (runs, uid) => runs.find((r) => r.display_title === `Refresh map ${uid}`);

    try {
      if (req.method === "GET") {
        const uid = new URL(req.url).searchParams.get("map_uid") ?? "";
        if (!MAP_UID.test(uid)) return json({ error: "invalid map_uid" }, 400);
        return json({ run: summarize(runForMap(await recentRuns(), uid)) });
      }

      if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
      // Browsers always send Origin; this keeps other websites from using the endpoint.
      if (req.headers.get("Origin") !== env.ALLOWED_ORIGIN) return json({ error: "forbidden" }, 403);

      let body;
      try {
        body = await req.json();
      } catch {
        return json({ error: "invalid JSON" }, 400);
      }
      const uid = String(body?.map_uid ?? "");
      if (!MAP_UID.test(uid)) return json({ error: "invalid map_uid" }, 400);

      const runs = await recentRuns();
      const active = runs.filter((r) => r.status !== "completed");
      const last = runForMap(runs, uid);

      if (last && last.status !== "completed") {
        return json({ started: false, reason: "running", run: summarize(last) }, 409);
      }
      const cooldownMs = Number(env.COOLDOWN_MINUTES || 10) * 60_000;
      const sinceLast = last ? Date.now() - Date.parse(last.created_at) : Infinity;
      if (sinceLast < cooldownMs) {
        return json(
          { started: false, reason: "cooldown", retryAfterSec: Math.ceil((cooldownMs - sinceLast) / 1000), run: summarize(last) },
          429,
        );
      }
      if (active.length >= Number(env.MAX_ACTIVE_RUNS || 5)) {
        return json({ started: false, reason: "busy" }, 429);
      }

      const dispatch = await gh("/dispatches", {
        method: "POST",
        body: JSON.stringify({ ref: env.GITHUB_REF || "main", inputs: { map_uid: uid } }),
      });
      if (dispatch.status !== 204) {
        return json({ error: "dispatch failed", status: dispatch.status, detail: await dispatch.text() }, 502);
      }
      return json({ started: true }, 202);
    } catch (e) {
      return json({ error: String(e?.message ?? e) }, 502);
    }
  },
};
