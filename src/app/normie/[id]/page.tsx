import Link from "next/link";
import { notFound } from "next/navigation";
import { rawDb } from "@/lib/db/client";
import { loadAllNormies, rowToScoreInput, buildScoringContext, type NormieRow } from "@/lib/scoring/context";
import { scoreNormie } from "@/lib/scoring";
import { hammingDistance, popcount } from "@/lib/normies/pixels";
import { NormieArt, NormieDiff } from "@/components/NormieArt";
import { ScoreBars } from "@/components/ScoreBars";
import { loadOriginalPixelsFor } from "@/lib/twins/load";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

function shortAddr(a: string) {
  if (!a || a === ZERO_ADDR) return "—";
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export default async function NormiePage({ params }: PageProps) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id) || id < 0 || id > 9999) notFound();

  const row = rawDb
    .prepare(
      "SELECT id, traits, owner, level, action_points, customized, pixel_count, original_pixels, current_pixels FROM normies WHERE id = ?"
    )
    .get(id) as NormieRow | undefined;

  if (!row) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-300">
          ← back to ranks
        </Link>
        <div className="mt-8 rounded-md border border-dashed border-[var(--color-edge)] p-12 text-center">
          <h1 className="text-xl text-zinc-200">Normie #{id} not yet ingested</h1>
          <p className="mt-2 text-sm text-zinc-500">
            ingest cursor hasn&apos;t reached this token. check back later.
          </p>
        </div>
      </div>
    );
  }

  const allRows = loadAllNormies();
  const ctx = buildScoringContext(allRows);
  const input = rowToScoreInput(row);
  const score = scoreNormie(input, ctx);
  const burned = !!(rawDb.prepare("SELECT 1 FROM burned_tokens WHERE token_id = ?").get(id) as { 1: number } | undefined);

  const drift =
    row.original_pixels && row.current_pixels
      ? hammingDistance(row.original_pixels, row.current_pixels)
      : 0;
  const driftPct = (drift / 1600) * 100;
  const origCount = row.original_pixels ? popcount(row.original_pixels) : 0;
  const curCount = row.current_pixels ? popcount(row.current_pixels) : 0;

  const twinRows = rawDb
    .prepare(
      "SELECT twin_id, similarity, rank FROM twins WHERE kind = 'current_to_original' AND normie_id = ? ORDER BY rank LIMIT 12"
    )
    .all(id) as Array<{ twin_id: number; similarity: number; rank: number }>;
  const twinPixels = loadOriginalPixelsFor(twinRows.map((t) => t.twin_id));

  const burnsReceived = rawDb
    .prepare(
      `SELECT commit_id, owner, token_count, action_points, committed_ts FROM burn_commitments WHERE receiver_token_id = ? ORDER BY committed_ts DESC LIMIT 10`
    )
    .all(id) as Array<{ commit_id: string; owner: string; token_count: number; action_points: number; committed_ts: number }>;

  const traits = JSON.parse(row.traits) as Record<string, string>;

  return (
    <div className="mx-auto max-w-[1200px] px-6 pb-24 pt-8">
      <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-300">
        ← back to ranks
      </Link>

      <section className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          <div className="aspect-square rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)]">
            <NormieArt buf={row.current_pixels} className="h-full w-full text-zinc-100" />
          </div>
          {row.customized && row.original_pixels && row.current_pixels ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">original</div>
                <div className="aspect-square rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)]">
                  <NormieArt buf={row.original_pixels} className="h-full w-full text-zinc-500" />
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">diff overlay</div>
                <div className="aspect-square rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)]">
                  <NormieDiff
                    original={row.original_pixels}
                    current={row.current_pixels}
                    className="h-full w-full"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">normie</div>
              <h1 className="text-3xl font-bold tracking-tight">#{row.id}</h1>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                normieRank
              </div>
              <div className="text-4xl font-bold tabular-nums text-[var(--color-accent)]">
                {score.score.toFixed(2)}
              </div>
              <div className="text-[10px] text-zinc-500">/ 100</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px]">
            {Object.entries(traits).map(([cat, val]) => (
              <span
                key={cat}
                className="rounded-sm border border-[var(--color-edge)] bg-[var(--color-panel)] px-2 py-1"
              >
                <span className="text-zinc-500">{cat}: </span>
                <span className="text-zinc-200">{val}</span>
              </span>
            ))}
            {burned && (
              <span className="rounded-sm bg-[var(--color-bad)]/15 px-2 py-1 text-[var(--color-bad)]">
                burned
              </span>
            )}
            {row.customized ? (
              <span className="rounded-sm bg-[var(--color-accent)]/15 px-2 py-1 text-[var(--color-accent)]">
                customized
              </span>
            ) : null}
          </div>

          <div className="rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)] p-4">
            <div className="mb-3 text-[10px] uppercase tracking-wider text-zinc-500">
              dimension breakdown
            </div>
            <ScoreBars dimensions={score.dimensions} />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <Stat label="owner" value={shortAddr(row.owner)} />
            <Stat label="level" value={String(row.level)} />
            <Stat label="action points" value={String(row.action_points)} />
            <Stat label="pixel count" value={String(row.pixel_count)} />
          </div>
        </div>
      </section>

      {row.customized && (
        <section className="mt-10">
          <SectionTitle>identity drift</SectionTitle>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <Stat label="drift" value={`${driftPct.toFixed(2)}%`} accent />
            <Stat label="pixels changed" value={String(drift)} />
            <Stat label="net pixel delta" value={`${curCount - origCount >= 0 ? "+" : ""}${curCount - origCount}`} />
            <Stat label="original count" value={String(origCount)} />
          </div>
        </section>
      )}

      <section className="mt-10">
        <SectionTitle>twin finder</SectionTitle>
        <p className="mt-1 text-xs text-zinc-500">
          tokens whose <span className="text-zinc-300">original</span> bitmap is closest to this normie&apos;s <span className="text-zinc-300">current</span> bitmap. similarity = 1 - hamming/1600.
        </p>
        {twinRows.length === 0 ? (
          <div className="mt-3 rounded-md border border-dashed border-[var(--color-edge)] p-6 text-center text-xs text-zinc-500">
            no close matches yet — twins are computed across ingested data; recompute as more normies are ingested.
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {twinRows.map((t) => (
              <Link
                key={t.twin_id}
                href={`/normie/${t.twin_id}`}
                className="group rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)] p-2 transition-colors hover:border-[var(--color-accent-dim)]"
              >
                <div className="aspect-square">
                  <NormieArt
                    buf={twinPixels.get(t.twin_id) ?? null}
                    className="h-full w-full text-zinc-300"
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] tabular-nums">
                  <span className="text-zinc-400">#{t.twin_id}</span>
                  <span className="text-[var(--color-accent)]">
                    {(t.similarity * 100).toFixed(1)}%
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {burnsReceived.length > 0 && (
        <section className="mt-10">
          <SectionTitle>action points received from burns</SectionTitle>
          <div className="mt-3 overflow-hidden rounded-md border border-[var(--color-edge)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--color-panel-2)] text-zinc-400">
                <tr>
                  <th className="px-3 py-2">commit</th>
                  <th className="px-3 py-2">burner</th>
                  <th className="px-3 py-2">tokens burned</th>
                  <th className="px-3 py-2 text-right">AP</th>
                  <th className="px-3 py-2 text-right">timestamp</th>
                </tr>
              </thead>
              <tbody>
                {burnsReceived.map((b) => (
                  <tr key={b.commit_id} className="border-t border-[var(--color-edge)]">
                    <td className="px-3 py-2 tabular-nums text-zinc-400">{b.commit_id}</td>
                    <td className="px-3 py-2 text-zinc-300">{shortAddr(b.owner)}</td>
                    <td className="px-3 py-2 tabular-nums text-zinc-300">{b.token_count}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[var(--color-accent)]">
                      {b.action_points}
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-500">
                      {new Date(b.committed_ts * 1000).toISOString().slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-10">
        <SectionTitle>full evidence</SectionTitle>
        <div className="mt-3 space-y-3">
          {score.dimensions.map((d) => (
            <details
              key={d.name}
              className="rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)] p-3"
            >
              <summary className="flex cursor-pointer items-center justify-between text-xs">
                <span className="text-zinc-300">{d.label}</span>
                <span className="tabular-nums text-zinc-400">
                  {d.value.toFixed(2)} / {d.max}
                </span>
              </summary>
              <pre className="mt-2 overflow-x-auto text-[10px] text-zinc-400">
                {JSON.stringify(d.evidence, null, 2)}
              </pre>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="border-b border-[var(--color-edge)] pb-1 text-[11px] uppercase tracking-[0.2em] text-zinc-500">
      {children}
    </h2>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-sm border border-[var(--color-edge)] bg-[var(--color-panel)] px-3 py-2">
      <div className="text-[9px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div
        className={`text-sm tabular-nums ${accent ? "text-[var(--color-accent)]" : "text-zinc-100"}`}
      >
        {value}
      </div>
    </div>
  );
}
