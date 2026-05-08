import { rawDb } from '../src/lib/db/client';
import { hammingDistance, PIXEL_COUNT } from '../src/lib/normies/pixels';

const TOP_K = Number(process.env.TWIN_TOP_K ?? 3);
const MIN_SIMILARITY = Number(process.env.TWIN_MIN_SIM ?? 0.78);

interface Row {
  id: number;
  customized: number;
  original_pixels: Buffer | null;
  current_pixels: Buffer | null;
}

const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

console.log('loading normies with pixels...');
const rows = rawDb
  .prepare(
    `SELECT id, customized, original_pixels, current_pixels
     FROM normies
     WHERE owner != ? AND original_pixels IS NOT NULL AND current_pixels IS NOT NULL`
  )
  .all(ZERO_ADDR) as Row[];

console.log(`scoring twins for ${rows.length} live normies...`);
const start = Date.now();

const ids = rows.map((r) => r.id);
const originals = rows.map((r) => r.original_pixels!);
const currents = rows.map((r) => r.current_pixels!);

interface TwinRow {
  normieId: number;
  twinId: number;
  similarity: number;
  rank: number;
}
const out: TwinRow[] = [];

for (let i = 0; i < rows.length; i++) {
  const cur = currents[i];
  const heap: Array<{ id: number; sim: number }> = [];
  for (let j = 0; j < rows.length; j++) {
    if (j === i) continue;
    const orig = originals[j];
    const dist = hammingDistance(cur, orig);
    const sim = 1 - dist / PIXEL_COUNT;
    if (sim < MIN_SIMILARITY) continue;
    if (heap.length < TOP_K) {
      heap.push({ id: ids[j], sim });
      heap.sort((a, b) => a.sim - b.sim);
    } else if (sim > heap[0].sim) {
      heap[0] = { id: ids[j], sim };
      heap.sort((a, b) => a.sim - b.sim);
    }
  }
  const sorted = heap.sort((a, b) => b.sim - a.sim);
  for (let k = 0; k < sorted.length; k++) {
    out.push({ normieId: ids[i], twinId: sorted[k].id, similarity: sorted[k].sim, rank: k + 1 });
  }
  if ((i + 1) % 250 === 0) {
    const elapsed = (Date.now() - start) / 1000;
    const rate = (i + 1) / elapsed;
    console.log(`  ${i + 1}/${rows.length} done (${rate.toFixed(0)}/s)`);
  }
}

console.log(`writing ${out.length} twin records...`);
const txn = rawDb.transaction((rows: TwinRow[]) => {
  rawDb.prepare(`DELETE FROM twins WHERE kind = 'current_to_original'`).run();
  const ins = rawDb.prepare(
    `INSERT INTO twins (normie_id, twin_id, similarity, kind, rank) VALUES (?, ?, ?, 'current_to_original', ?)`
  );
  for (const r of rows) ins.run(r.normieId, r.twinId, r.similarity, r.rank);
});
txn(out);
console.log(`done in ${((Date.now() - start) / 1000).toFixed(1)}s`);
