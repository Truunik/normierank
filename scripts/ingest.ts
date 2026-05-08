import { eq } from 'drizzle-orm';
import { db, schema, rawDb } from '../src/lib/db/client';
import { normiesApi, NormiesApiError } from '../src/lib/normies/client';
import { parseAttributes } from '../src/lib/normies/types';
import { pixelStringToBuffer } from '../src/lib/normies/pixels';

const TOTAL_TOKENS = Number(process.env.MAX_TOKEN ?? 10000);
const PROGRESS_EVERY = Number(process.env.PROGRESS_EVERY ?? 25);

function now() {
  return Math.floor(Date.now() / 1000);
}

function setState(key: string, value: string) {
  rawDb
    .prepare(
      'INSERT INTO ingest_state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
    )
    .run(key, value, now());
}

function getState(key: string): string | undefined {
  const row = rawDb.prepare('SELECT value FROM ingest_state WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value;
}

function logIngest(phase: string, status: string, tokenId: number | null, message?: string) {
  rawDb
    .prepare(
      'INSERT INTO ingest_log (ts, phase, token_id, status, message) VALUES (?, ?, ?, ?, ?)'
    )
    .run(now(), phase, tokenId, status, message ?? null);
}

async function ingestBurnedSet(): Promise<Set<number>> {
  console.log('[burned] sweeping burned-tokens...');
  const burned = new Set<number>();
  const limit = 100;
  let offset = Number(getState('burned_offset') ?? 0);
  while (true) {
    const page = await normiesApi.burnedTokens(limit, offset);
    if (page.length === 0) break;
    const txn = rawDb.transaction((rows: typeof page) => {
      const upsert = rawDb.prepare(
        'INSERT INTO burned_tokens (token_id, commit_id, pixel_count, block_number) VALUES (?, ?, ?, ?) ON CONFLICT(token_id) DO UPDATE SET commit_id = excluded.commit_id, pixel_count = excluded.pixel_count, block_number = excluded.block_number'
      );
      for (const row of rows) {
        const tokenId = Number(row.tokenId);
        burned.add(tokenId);
        upsert.run(
          tokenId,
          row.commitId ?? '',
          row.pixelCount ?? 0,
          Number(row.blockNumber ?? 0)
        );
      }
    });
    txn(page);
    offset += page.length;
    setState('burned_offset', String(offset));
    console.log(`[burned] +${page.length} (total fetched ${offset})`);
  }
  const all = rawDb.prepare('SELECT token_id FROM burned_tokens').all() as Array<{ token_id: number }>;
  for (const r of all) burned.add(r.token_id);
  console.log(`[burned] complete: ${burned.size} tokens marked burned`);
  return burned;
}

async function ingestBurns() {
  console.log('[burns] sweeping commitments...');
  const limit = 100;
  let offset = Number(getState('burns_offset') ?? 0);
  while (true) {
    const page = await normiesApi.burns(limit, offset);
    if (page.length === 0) break;
    const txn = rawDb.transaction((rows: typeof page) => {
      const upsert = rawDb.prepare(
        `INSERT INTO burn_commitments (commit_id, owner, receiver_token_id, token_count, action_points, burn_percent, committed_ts, revealed_ts, revealed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(commit_id) DO UPDATE SET
           owner = excluded.owner,
           receiver_token_id = excluded.receiver_token_id,
           token_count = excluded.token_count,
           action_points = excluded.action_points,
           burn_percent = excluded.burn_percent,
           committed_ts = excluded.committed_ts,
           revealed_ts = excluded.revealed_ts,
           revealed = excluded.revealed`
      );
      for (const row of rows) {
        upsert.run(
          row.commitId,
          row.owner,
          Number(row.receiverTokenId),
          row.tokenCount,
          Number(row.totalActions ?? row.transferredActionPoints ?? row.actionPoints ?? 0),
          row.burnPercent ?? 0,
          Number(row.timestamp ?? 0),
          row.revealTimestamp ? Number(row.revealTimestamp) : null,
          row.revealed ? 1 : 0
        );
      }
    });
    txn(page);
    offset += page.length;
    setState('burns_offset', String(offset));
    console.log(`[burns] +${page.length} (total ${offset})`);
    if (page.length < limit) break;
  }
  console.log('[burns] complete');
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
        logIngest('tokens', 'owner_500', id, 'treating as unowned');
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
         traits = excluded.traits,
         traits_binary = excluded.traits_binary,
         owner = excluded.owner,
         level = excluded.level,
         action_points = excluded.action_points,
         customized = excluded.customized,
         pixel_count = excluded.pixel_count,
         delegate = excluded.delegate,
         delegate_set_by = excluded.delegate_set_by,
         original_pixels = excluded.original_pixels,
         current_pixels = excluded.current_pixels,
         ingested_at = excluded.ingested_at`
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

async function ingestTokens(burned: Set<number>) {
  const cursor = Number(getState('token_cursor') ?? 0);
  console.log(`[tokens] starting at cursor ${cursor} of ${TOTAL_TOKENS}`);
  const startedAt = Date.now();
  let processed = 0;

  for (let id = cursor; id < TOTAL_TOKENS; id++) {
    const isBurned = burned.has(id);
    try {
      await ingestToken(id, isBurned);
      logIngest('tokens', 'ok', id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      logIngest('tokens', 'error', id, msg);
      console.error(`[tokens] #${id} error: ${msg}`);
    }
    processed++;
    setState('token_cursor', String(id + 1));
    if ((processed % PROGRESS_EVERY) === 0) {
      const elapsedMs = Date.now() - startedAt;
      const rate = processed / (elapsedMs / 1000);
      const remaining = TOTAL_TOKENS - (id + 1);
      const etaSec = remaining / rate;
      console.log(
        `[tokens] #${id} processed=${processed} rate=${rate.toFixed(2)}/s burned=${isBurned ? 'y' : 'n'} cust=${(rawDb.prepare('SELECT COUNT(*) as c FROM normies WHERE customized=1').get() as { c: number }).c} ETA=${(etaSec / 60).toFixed(1)}min`
      );
    }
  }
  console.log('[tokens] complete');
}

async function main() {
  const phase = process.argv[2] ?? 'all';
  if (phase === 'burned' || phase === 'all') {
    await ingestBurnedSet();
  }
  if (phase === 'burns' || phase === 'all') {
    await ingestBurns();
  }
  if (phase === 'tokens' || phase === 'all') {
    const burnedRows = rawDb.prepare('SELECT token_id FROM burned_tokens').all() as Array<{ token_id: number }>;
    const burned = new Set<number>(burnedRows.map((r) => r.token_id));
    console.log(`[tokens] using ${burned.size} burned tokens from db`);
    await ingestTokens(burned);
  }
  console.log('ingest done.');
}

main().catch((e) => {
  console.error('ingest failed:', e);
  process.exit(1);
});
