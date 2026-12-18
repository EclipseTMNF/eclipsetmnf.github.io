"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Set at build time by the deploy workflow (repository variable REFRESH_URL). Without it the button is hidden.
const REFRESH_URL = process.env.NEXT_PUBLIC_REFRESH_URL;
const POLL_MS = 15_000;
const GIVE_UP_MS = 30 * 60_000;
// A run created this long before the click still counts as ours (clock skew between browser and GitHub)
const SKEW_MS = 60_000;

interface RunInfo {
  status: string;
  conclusion: string | null;
  createdAt: string;
  updatedAt: string;
  url: string;
}

type State =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "running"; run: RunInfo | null }
  | { kind: "done"; run: RunInfo; live: boolean }
  | { kind: "failed"; run: RunInfo }
  | { kind: "refused"; message: string; run?: RunInfo | null }
  | { kind: "error"; message: string };

const storageKey = (uid: string) => `eclipse-refresh:${uid}`;

function minutesText(sec: number) {
  const m = Math.ceil(sec / 60);
  return `${m} minute${m === 1 ? "" : "s"}`;
}

export function RefreshButton({ mapUid, exportedAt }: { mapUid: string; exportedAt: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPolling = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const poll = useCallback(
    async (clickedAt: number) => {
      stopPolling();
      if (Date.now() - clickedAt > GIVE_UP_MS) {
        localStorage.removeItem(storageKey(mapUid));
        setState({ kind: "error", message: "The refresh is taking unusually long. Check back later." });
        return;
      }
      try {
        const res = await fetch(`${REFRESH_URL}?map_uid=${encodeURIComponent(mapUid)}`);
        const data: { run: RunInfo | null } = await res.json();
        const run = data.run && Date.parse(data.run.createdAt) >= clickedAt - SKEW_MS ? data.run : null;
        if (run?.status === "completed") {
          localStorage.removeItem(storageKey(mapUid));
          if (run.conclusion === "success") {
            // This page already shows the new data if it was exported after the run started
            setState({ kind: "done", run, live: Date.parse(exportedAt) >= Date.parse(run.createdAt) });
          } else {
            setState({ kind: "failed", run });
          }
          return;
        }
        setState({ kind: "running", run });
      } catch {
        // transient network trouble: keep the spinner and try again
      }
      timer.current = setTimeout(() => poll(clickedAt), POLL_MS);
    },
    [mapUid, exportedAt],
  );

  // Resume a refresh started earlier from this browser (e.g. the page was reloaded meanwhile)
  useEffect(() => {
    if (!REFRESH_URL) return;
    const saved = Number(localStorage.getItem(storageKey(mapUid)));
    if (saved && Date.now() - saved < GIVE_UP_MS) {
      setState({ kind: "running", run: null });
      poll(saved);
    }
    return stopPolling;
  }, [mapUid, poll]);

  if (!REFRESH_URL) return null;

  async function start() {
    setState({ kind: "starting" });
    const clickedAt = Date.now();
    try {
      const res = await fetch(REFRESH_URL!, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ map_uid: mapUid }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 && data.started) {
        localStorage.setItem(storageKey(mapUid), String(clickedAt));
        setState({ kind: "running", run: null });
        timer.current = setTimeout(() => poll(clickedAt), 5_000);
      } else if (data.reason === "running") {
        const since = Date.parse(data.run?.createdAt ?? "") || clickedAt;
        localStorage.setItem(storageKey(mapUid), String(since));
        setState({ kind: "running", run: data.run ?? null });
        timer.current = setTimeout(() => poll(since), POLL_MS);
      } else if (data.reason === "cooldown") {
        setState({ kind: "refused", message: `This track was refreshed recently. Try again in ${minutesText(data.retryAfterSec)}.`, run: data.run });
      } else if (data.reason === "busy") {
        setState({ kind: "refused", message: "Several refreshes are already running. Try again in a few minutes." });
      } else {
        setState({ kind: "error", message: "The refresh couldn't be started." });
      }
    } catch {
      setState({ kind: "error", message: "Couldn't reach the refresh service." });
    }
  }

  const busy = state.kind === "starting" || state.kind === "running";
  const runLink = (run?: RunInfo | null) =>
    run ? (
      <a href={run.url} target="_blank" rel="noreferrer" className="underline decoration-slate-600 underline-offset-2 hover:text-slate-200">
        view run ↗
      </a>
    ) : null;

  let message: React.ReactNode = null;
  if (state.kind === "starting") message = "Starting…";
  else if (state.kind === "running")
    message = (
      <>
        {state.run?.status === "in_progress"
          ? "Fetching TMX and Dedimania, then rebuilding the site. This takes a few minutes."
          : "Waiting to start…"}{" "}
        {runLink(state.run)}
      </>
    );
  else if (state.kind === "done")
    message = state.live ? (
      "Leaderboard updated."
    ) : (
      <>
        Updated. New times can take a few minutes to appear.{" "}
        <button onClick={() => location.reload()} className="font-medium text-corona hover:underline">
          Reload
        </button>
      </>
    );
  else if (state.kind === "failed") message = <>The refresh failed. {runLink(state.run)}</>;
  else if (state.kind === "refused") message = <>{state.message} {runLink(state.run)}</>;
  else if (state.kind === "error") message = state.message;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        onClick={start}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-1.5 text-sm text-slate-200 transition-colors hover:border-corona hover:text-corona disabled:cursor-default disabled:border-line disabled:text-slate-400"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden>
          <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.5H13" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {busy ? "Refreshing…" : "Refresh leaderboard"}
      </button>
      {message && <span className="text-xs text-slate-400" aria-live="polite">{message}</span>}
    </div>
  );
}
