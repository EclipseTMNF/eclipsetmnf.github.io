/** 17230 (ms) -> "17.23", 83400 -> "1:23.40" (TMNF times are in ms, shown to hundredths) */
export function formatTime(ms: number | null | undefined): string {
  if (ms == null) return "–";
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalS = Math.floor(totalCs / 100);
  const s = totalS % 60;
  const m = Math.floor(totalS / 60) % 60;
  const h = Math.floor(totalS / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (h) return `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`;
  if (m) return `${m}:${pad(s)}.${pad(cs)}`;
  return `${s}.${pad(cs)}`;
}

export function formatGap(ms: number): string {
  return ms === 0 ? "" : `+${formatTime(ms)}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
  });
}

export const tmxTrackUrl = (id: number) => `https://tmnf.exchange/trackshow/${id}`;
export const tmxUserUrl = (id: string) => `https://tmnf.exchange/usershow/${id}`;
export const dediPlayerUrl = (login: string) => `http://dedimania.net/tmstats/?do=stat&Login=${encodeURIComponent(login)}&Show=RECORDS`;
