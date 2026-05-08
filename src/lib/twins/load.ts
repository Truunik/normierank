import { rawDb } from '../db/client';

export interface TwinEntry {
  twinId: number;
  similarity: number;
  rank: number;
}

export function loadTwinsFor(ids: number[]): Map<number, TwinEntry[]> {
  if (ids.length === 0) return new Map();
  const placeholders = ids.map(() => '?').join(',');
  const rows = rawDb
    .prepare(
      `SELECT normie_id, twin_id, similarity, rank
       FROM twins
       WHERE kind = 'current_to_original' AND normie_id IN (${placeholders})
       ORDER BY normie_id, rank`
    )
    .all(...ids) as Array<{
    normie_id: number;
    twin_id: number;
    similarity: number;
    rank: number;
  }>;
  const map = new Map<number, TwinEntry[]>();
  for (const r of rows) {
    const arr = map.get(r.normie_id) ?? [];
    arr.push({ twinId: r.twin_id, similarity: r.similarity, rank: r.rank });
    map.set(r.normie_id, arr);
  }
  return map;
}

export function loadOriginalPixelsFor(ids: number[]): Map<number, Buffer> {
  if (ids.length === 0) return new Map();
  const placeholders = ids.map(() => '?').join(',');
  const rows = rawDb
    .prepare(`SELECT id, original_pixels FROM normies WHERE id IN (${placeholders})`)
    .all(...ids) as Array<{ id: number; original_pixels: Buffer | null }>;
  const map = new Map<number, Buffer>();
  for (const r of rows) {
    if (r.original_pixels) map.set(r.id, r.original_pixels);
  }
  return map;
}
