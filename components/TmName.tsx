import { parseFormatting } from "@/lib/tmtext";

/** Renders a name containing TrackMania $-formatting codes. Colours are lifted slightly so dark codes stay readable. */
export function TmName({ name, plain = false, className = "" }: { name: string; plain?: boolean; className?: string }) {
  const segments = parseFormatting(name);
  if (plain) return <span className={className}>{segments.map((s) => (s.upper ? s.text.toUpperCase() : s.text)).join("")}</span>;
  return (
    <span className={className}>
      {segments.map((s, i) => (
        <span
          key={i}
          style={{
            color: s.color ? `color-mix(in oklab, ${s.color} 80%, white)` : undefined,
            fontWeight: s.bold ? 700 : undefined,
            fontStyle: s.italic ? "italic" : undefined,
            letterSpacing: s.wide ? "0.08em" : s.narrow ? "-0.04em" : undefined,
            textTransform: s.upper ? "uppercase" : undefined,
          }}
        >
          {s.text}
        </span>
      ))}
    </span>
  );
}
