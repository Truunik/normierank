import Link from "next/link";
import { rawDb } from "@/lib/db/client";
import { loadAllNormies, rowToScoreInput, buildScoringContext } from "@/lib/scoring/context";
import { scoreNormie } from "@/lib/scoring";
import { loadTwinsFor, loadOriginalPixelsFor } from "@/lib/twins/load";
import { NormieCard, type CardData } from "@/components/NormieCard";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 60;

interface PageProps {
  searchParams: Promise<{
    page?: string;
    only?: string;
    sort?: string;
  }>;
}

function getIngestState(): { cursor: number; tokensIngested: number } {
  const cursor = (rawDb.prepare("SELECT value FROM ingest_state WHERE key='token_cursor'").get() as
    | { value: string }
    | undefined)?.value;
  const tokensIngested = (rawDb.prepare("SELECT COUNT(*) as c FROM normies").get() as { c: number }).c;
  return { cursor: Number(cursor ?? 0), tokensIngested };
}

export default async function HomePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));
  const only = params.only ?? "all";
  const sort = params.sort ?? "score";

  const rows = loadAllNormies();
  const ctx = buildScoringContext(rows);
  const burnedSet = new Set<number>(
    (rawDb.prepare("SELECT token_id FROM burned_tokens").all() as Array<{ token_id: number }>).map(
      (r) => r.token_id
    )
  );

  const scored = rows
    .map((row) => {
      const input = rowToScoreInput(row);
      const score = scoreNormie(input, ctx);
      const isBurned = burnedSet.has(row.id);
      const owner = row.owner.toLowerCase();
      const holdings = ctx.holderCounts.get(owner) ?? 0;
      const isWhale = holdings >= ctx.whaleThreshold;
      return {
        id: row.id,
        score,
        owner: row.owner,
        customized: !!row.customized,
        level: row.level,
        actionPoints: row.action_points,
        pixelCount: row.pixel_count,
        isWhale,
        isBurned,
        originalPixels: row.original_pixels,
        currentPixels: row.current_pixels,
      };
    })
    .filter((s) => {
      if (only === "customized") return s.customized;
      if (only === "whale") return s.isWhale;
      if (only === "live") return !s.isBurned;
      return true;
    });

  const sorted = scored.sort((a, b) => {
    if (sort === "drift") {
      const da = a.originalPixels && a.currentPixels ? cheapHamming(a.originalPixels, a.currentPixels) : 0;
      const db_ = b.originalPixels && b.currentPixels ? cheapHamming(b.originalPixels, b.currentPixels) : 0;
      return db_ - da;
    }
    if (sort === "ap") return b.actionPoints - a.actionPoints;
    if (sort === "id") return a.id - b.id;
    return b.score.score - a.score.score;
  });

  const ranked = sorted.map((s, i) => ({
    id: s.id,
    rank: i + 1,
    score: s.score,
    owner: s.owner,
    customized: s.customized,
    level: s.level,
    actionPoints: s.actionPoints,
    pixelCount: s.pixelCount,
    isWhale: s.isWhale,
    isBurned: s.isBurned,
    originalPixels: s.originalPixels,
    currentPixels: s.currentPixels,
  }));

  const totalPages = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const pageSlice = ranked.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const visibleIds = pageSlice.map((s) => s.id);
  const twinsByNormie = loadTwinsFor(visibleIds);
  const allTwinIds = new Set<number>();
  for (const list of twinsByNormie.values()) for (const t of list) allTwinIds.add(t.twinId);
  const twinPixels = loadOriginalPixelsFor([...allTwinIds]);

  const pageItems: CardData[] = pageSlice.map((s) => ({
    ...s,
    twins: (twinsByNormie.get(s.id) ?? []).map((t) => ({
      twinId: t.twinId,
      similarity: t.similarity,
      rank: t.rank,
      originalPixels: twinPixels.get(t.twinId) ?? null,
    })),
  }));
  const ingest = getIngestState();
  const ingestPct = (ingest.cursor / 10000) * 100;

  const live = scored.length;
  const customizedCount = scored.filter((s) => s.customized).length;
  const whaleCount = new Set(
    scored.filter((s) => s.isWhale).map((s) => s.owner.toLowerCase())
  ).size;

  return (
    <div className="mx-auto max-w-[1400px] px-6 pb-24 pt-8">
      <section className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">
          on-chain reputation for every <span className="text-[var(--color-accent)]">normie</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          every Normie scored 0–100 across four evidence-linked dimensions.
          rarity, pedigree, drift, and AP yield. hover any card to see what changed since the original.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Stat label="ingested" value={`${ingest.tokensIngested} / 10000`} />
          <Stat label="customized" value={String(customizedCount)} />
          <Stat label="whales" value={String(whaleCount)} />
          <Stat label="in view" value={String(ranked.length)} />
        </div>
        <div className="mt-3 h-1 w-full overflow-hidden rounded bg-[var(--color-panel-2)]">
          <div
            className="h-full bg-[var(--color-accent)]"
            style={{ width: `${ingestPct.toFixed(2)}%` }}
          />
        </div>
        <div className="mt-1 text-[10px] text-zinc-500">
          live ingest from api.normies.art · cursor at {ingest.cursor} of 10,000
        </div>
      </section>

      <Filters only={only} sort={sort} />

      {pageItems.length === 0 ? (
        <div className="mt-16 rounded-md border border-dashed border-[var(--color-edge)] p-12 text-center text-sm text-zinc-400">
          no normies match those filters yet — ingest is still running.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {pageItems.map((d) => (
            <NormieCard key={d.id} data={d} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination current={page} total={totalPages} only={only} sort={sort} />
      )}
    </div>
  );
}

function cheapHamming(a: Buffer, b: Buffer): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let v = a[i] ^ b[i];
    v = v - ((v >> 1) & 0x55);
    v = (v & 0x33) + ((v >> 2) & 0x33);
    d += (v + (v >> 4)) & 0x0f;
  }
  return d;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm border border-[var(--color-edge)] bg-[var(--color-panel)] px-3 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="text-sm tabular-nums text-zinc-100">{value}</div>
    </div>
  );
}

function Filters({ only, sort }: { only: string; sort: string }) {
  const onlys = [
    ["all", "all"],
    ["live", "live"],
    ["customized", "customized"],
    ["whale", "whale-held"],
  ] as const;
  const sorts = [
    ["score", "rank"],
    ["drift", "most drift"],
    ["ap", "most AP"],
    ["id", "id ↑"],
  ] as const;
  return (
    <div className="flex flex-wrap items-center gap-4 border-y border-[var(--color-edge)] py-3 text-xs">
      <div className="flex items-center gap-2">
        <span className="text-zinc-500">filter</span>
        {onlys.map(([k, label]) => (
          <Link
            key={k}
            href={{ query: { only: k, sort } }}
            className={`rounded-sm border px-2 py-0.5 ${only === k ? "border-[var(--color-accent)] text-[var(--color-accent)]" : "border-[var(--color-edge)] text-zinc-400"}`}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-zinc-500">sort</span>
        {sorts.map(([k, label]) => (
          <Link
            key={k}
            href={{ query: { only, sort: k } }}
            className={`rounded-sm border px-2 py-0.5 ${sort === k ? "border-[var(--color-accent)] text-[var(--color-accent)]" : "border-[var(--color-edge)] text-zinc-400"}`}
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function Pagination({
  current,
  total,
  only,
  sort,
}: {
  current: number;
  total: number;
  only: string;
  sort: string;
}) {
  const prev = Math.max(1, current - 1);
  const next = Math.min(total, current + 1);
  return (
    <div className="mt-8 flex items-center justify-center gap-2 text-xs">
      <Link
        href={{ query: { page: prev, only, sort } }}
        className="rounded-sm border border-[var(--color-edge)] px-3 py-1.5 text-zinc-400 hover:border-[var(--color-accent-dim)]"
      >
        ← prev
      </Link>
      <span className="px-2 tabular-nums text-zinc-500">
        page {current} / {total}
      </span>
      <Link
        href={{ query: { page: next, only, sort } }}
        className="rounded-sm border border-[var(--color-edge)] px-3 py-1.5 text-zinc-400 hover:border-[var(--color-accent-dim)]"
      >
        next →
      </Link>
    </div>
  );
}
