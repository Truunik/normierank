import { rawDb } from '../src/lib/db/client';
import { normiesApi, NormiesApiError } from '../src/lib/normies/client';
import { parseAttributes } from '../src/lib/normies/types';
import { pixelStringToBuffer } from '../src/lib/normies/pixels';

function now() {
  return Math.floor(Date.now() / 1000);
}

function logIngest(phase: string, status: string, tokenId: number | null, message?: string) {
  rawDb
    .prepare('INSERT INTO ingest_log (ts, phase, token_id, status, message) VALUES (?, ?, ?, ?, ?)')
    .run(now(), phase, tokenId, status, message ?? null);
}

async function ingestToken(id: number, isBurned: boolean) {
  const meta = await normiesApi.metadata(id);
  const parsed = parseAttributes(meta.attributes);

  let owner = '0x0000000000000000000000000000000000000000';
  if (!isBurned) {
    try {
      const o = await normiesApi.owner(id);
      owner = o.owner;
    } catch (e) {
      if (e instanceof NormiesApiError && e.status === 500) {
        logIngest('backfill', 'owner_500', id);
      } else throw e;
    }
  }

  let originalPixelsBuf: Buffer | null = null;
  let currentPixelsBuf: Buffer | null = null;
  if (!isBurned) {
    const original = await normiesApi.originalPixels(id);
    originalPixelsBuf = pixelStringToBuffer(original);
    if (parsed.customized) {
      const current = await normiesApi.pixels(id);
      currentPixelsBuf = pixelStringToBuffer(current);
    } else {
      currentPixelsBuf = originalPixelsBuf;
    }
  }

  rawDb
    .prepare(
      `INSERT INTO normies (id, traits, traits_binary, owner, level, action_points, customized, pixel_count, delegate, delegate_set_by, original_pixels, current_pixels, ingested_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         traits = excluded.traits, owner = excluded.owner, level = excluded.level,
         action_points = excluded.action_points, customized = excluded.customized,
         pixel_count = excluded.pixel_count, original_pixels = excluded.original_pixels,
         current_pixels = excluded.current_pixels, ingested_at = excluded.ingested_at`
    )
    .run(
      id,
      JSON.stringify(parsed.traits),
      '',
      owner,
      parsed.level,
      parsed.actionPoints,
      parsed.customized ? 1 : 0,
      parsed.pixelCount,
      null,
      null,
      originalPixelsBuf,
      currentPixelsBuf,
      now()
    );
}

async function main() {
  const missing = (rawDb
    .prepare(
      "SELECT DISTINCT token_id FROM ingest_log WHERE status='error' AND token_id NOT IN (SELECT id FROM normies) ORDER BY token_id"
    )
    .all() as Array<{ token_id: number }>).map((r) => r.token_id);
  const burned = new Set(
    (rawDb.prepare('SELECT token_id FROM burned_tokens').all() as Array<{ token_id: number }>).map(
      (r) => r.token_id
    )
  );
  console.log(`backfilling ${missing.length} tokens that previously failed...`);
  let ok = 0;
  let stillFailed = 0;
  for (const id of missing) {
    let attempts = 0;
    const maxAttempts = 3;
    while (attempts < maxAttempts) {
      attempts++;
      try {
        await ingestToken(id, burned.has(id));
        logIngest('backfill', 'ok', id, `attempt ${attempts}`);
        ok++;
        console.log(`  #${id} ok (attempt ${attempts})`);
        break;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (attempts >= maxAttempts) {
          logIngest('backfill', 'error', id, msg);
          stillFailed++;
          console.error(`  #${id} STILL FAILED after ${maxAttempts}: ${msg}`);
        } else {
          await new Promise((r) => setTimeout(r, 2000 * attempts));
        }
      }
    }
  }
  console.log(`\nbackfill done: ${ok} recovered, ${stillFailed} still failing`);
}

main().catch((e) => {
  console.error('backfill failed:', e);
  process.exit(1);
});
