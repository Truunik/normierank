import type { Dimension } from "@/lib/scoring";

const COLORS: Record<string, string> = {
  rarity: "var(--color-accent)",
  pedigree: "#60a5fa",
  drift: "#f472b6",
  ap_yield: "#fbbf24",
};

export function ScoreBars({ dimensions }: { dimensions: Dimension[] }) {
  return (
    <div className="space-y-1">
      {dimensions.map((d) => {
        const pct = (d.value / d.max) * 100;
        return (
          <div key={d.name} className="flex items-center gap-2 text-[10px] tabular-nums">
            <span className="w-14 text-zinc-500">{d.label}</span>
            <span className="relative h-1.5 flex-1 rounded-sm bg-[var(--color-panel-2)]">
              <span
                className="absolute inset-y-0 left-0 rounded-sm"
                style={{ width: `${pct}%`, background: COLORS[d.name] ?? "var(--color-accent)" }}
              />
            </span>
            <span className="w-8 text-right text-zinc-400">{d.value.toFixed(1)}</span>
          </div>
        );
      })}
    </div>
  );
}
