/** Records set per month: single series, so one hue and no legend; hover shows the exact value. */
export function ActivityChart({ data }: { data: { month: string; records: number }[] }) {
  if (data.length === 0) return <p className="p-5 text-sm text-slate-400">No dated records yet.</p>;
  // fill gaps so time reads evenly
  const months: { month: string; records: number }[] = [];
  const counts = new Map(data.map((d) => [d.month, d.records]));
  let [y, m] = data[0].month.split("-").map(Number);
  const [ey, em] = data[data.length - 1].month.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    months.push({ month: key, records: counts.get(key) ?? 0 });
    m++;
    if (m > 12) { m = 1; y++; }
  }
  const max = Math.max(...months.map((d) => d.records));
  const label = (k: string) => new Date(k + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });
  const tickEvery = Math.ceil(months.length / 8);
  return (
    <div className="px-5 pb-4 pt-6">
      <div className="relative flex h-40 items-end gap-[2px] border-b border-line">
        <span className="tabular absolute -top-5 left-0 text-[10px] text-slate-500">{max}</span>
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
        {months.map((d) => (
          <div key={d.month} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t-[4px] bg-corona/80 transition-colors group-hover:bg-corona"
              style={{ height: `${(d.records / max) * 100}%`, minHeight: d.records ? 2 : 0 }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-ink px-2 py-1 text-xs text-slate-200 shadow-lg group-hover:block">
              {label(d.month)}: <span className="tabular font-semibold">{d.records}</span> best times
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-[2px]">
        {months.map((d, i) => (
          <div key={d.month} className="flex-1 text-center text-[10px] text-slate-500">
            {i % tickEvery === 0 ? label(d.month) : ""}
          </div>
        ))}
      </div>
    </div>
  );
}
