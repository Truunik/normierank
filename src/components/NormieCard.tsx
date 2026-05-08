import Link from "next/link";
import { NormieArt, NormieDiff } from "./NormieArt";
import { ScoreBars } from "./ScoreBars";
import type { NormieScore } from "@/lib/scoring";
import { hammingDistance, popcount } from "@/lib/normies/pixels";

interface TwinView {
  twinId: number;
  similarity: number;
  rank: number;
  originalPixels: Buffer | null;
}

interface CardData {
  id: number;
  rank: number;
  score: NormieScore;
  owner: string;
  customized: boolean;
  level: number;
  actionPoints: number;
  pixelCount: number;
  isWhale: boolean;
  isBurned: boolean;
  originalPixels: Buffer | null;
  currentPixels: Buffer | null;
  twins: TwinView[];
}

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

function shortAddr(a: string) {
  if (!a || a === ZERO_ADDR) return "—";
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export function NormieCard({ data }: { data: CardData }) {
  const drift =
    data.originalPixels && data.currentPixels
      ? hammingDistance(data.originalPixels, data.currentPixels)
      : 0;
  const driftPct = (drift / 1600) * 100;
  const origCount = data.originalPixels ? popcount(data.originalPixels) : 0;
  const curCount = data.currentPixels ? popcount(data.currentPixels) : 0;
  return (
    <Link
      href={`/normie/${data.id}`}
      className="group relative flex flex-col rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)] transition-colors hover:z-20 hover:border-[var(--color-accent-dim)]"
    >
      <div className="relative aspect-square">
        <NormieArt buf={data.currentPixels} className="absolute inset-0 h-full w-full text-zinc-200 transition-opacity duration-300 group-hover:opacity-0" />
        {data.customized && data.originalPixels && data.currentPixels ? (
          <NormieDiff
            original={data.originalPixels}
            current={data.currentPixels}
            className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        ) : (
          <NormieArt buf={data.originalPixels} className="absolute inset-0 h-full w-full text-zinc-500 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        )}
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <span className="rounded-sm border border-[var(--color-edge)] bg-black/70 px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-300">
            #{data.id}
          </span>
        </div>
        <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
          <span className="rounded-sm bg-[var(--color-accent)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-black">
            {data.score.score.toFixed(1)}
          </span>
          <span className="rounded-sm border border-[var(--color-edge)] bg-black/70 px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-400">
            rank #{data.rank}
          </span>
        </div>
        {data.customized && (
          <span className="absolute bottom-2 left-2 rounded-sm bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[10px] text-[var(--color-accent)]">
            customized · drift {driftPct.toFixed(1)}%
          </span>
        )}
        {data.isBurned && (
          <span className="absolute bottom-2 left-2 rounded-sm bg-[var(--color-bad)]/15 px-1.5 py-0.5 text-[10px] text-[var(--color-bad)]">
            burned
          </span>
        )}
        {data.isWhale && !data.isBurned && (
          <span className="absolute bottom-2 right-2 rounded-sm bg-blue-500/15 px-1.5 py-0.5 text-[10px] text-blue-400">
            whale-held
          </span>
        )}
      </div>
      <div className="space-y-2 px-3 py-3">
        <ScoreBars dimensions={data.score.dimensions} />
        <div className="flex items-center justify-between border-t border-[var(--color-edge)] pt-2 text-[10px] text-zinc-500">
          <span>{shortAddr(data.owner)}</span>
          <span>
            L{data.level} · {data.actionPoints} AP · {data.pixelCount}px
          </span>
        </div>
      </div>

      <div className="pointer-events-none absolute left-1/2 top-full z-40 mt-2 w-[280px] -translate-x-1/2 scale-95 rounded-md border border-[var(--color-edge)] bg-[var(--color-panel-2)] p-3 opacity-0 shadow-2xl transition-all duration-150 group-hover:scale-100 group-hover:opacity-100">
        <div className="mb-2 text-[10px] uppercase tracking-wider text-zinc-500">
          identity drift
        </div>
        {data.customized && data.originalPixels && data.currentPixels ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-zinc-400">drift</span>
              <span className="text-[var(--color-accent)]">{driftPct.toFixed(2)}%</span>
            </div>
            <div className="flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-zinc-400">pixels changed</span>
              <span className="text-zinc-200">{drift}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-zinc-400">net pixel delta</span>
              <span className="text-zinc-200">
                {curCount - origCount >= 0 ? "+" : ""}
                {curCount - origCount}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-zinc-500">untouched original — no drift</div>
        )}
        <div className="mt-3 mb-1 text-[10px] uppercase tracking-wider text-zinc-500">
          twin finder
        </div>
        {data.twins.length === 0 ? (
          <div className="text-[11px] text-zinc-500">no close matches above 78%</div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {data.twins.map((t) => (
              <div
                key={t.twinId}
                className="flex flex-col items-center rounded-sm bg-[var(--color-panel)] p-1.5"
              >
                <NormieArt
                  buf={t.originalPixels}
                  className="aspect-square w-full text-zinc-300"
                />
                <div className="mt-1 text-[9px] tabular-nums text-zinc-400">#{t.twinId}</div>
                <div className="text-[9px] tabular-nums text-[var(--color-accent)]">
                  {(t.similarity * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 border-t border-[var(--color-edge)] pt-2 text-[9px] text-zinc-500">
          click for full lineage →
        </div>
      </div>
    </Link>
  );
}

export type { CardData, TwinView };
