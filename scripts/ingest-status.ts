import { rawDb } from '../src/lib/db/client';

const TOTAL = 10000;

const cursor = (rawDb.prepare("SELECT value FROM ingest_state WHERE key='token_cursor'").get() as { value?: string } | undefined)?.value;
const burnedOff = (rawDb.prepare("SELECT value FROM ingest_state WHERE key='burned_offset'").get() as { value?: string } | undefined)?.value;
const burnsOff = (rawDb.prepare("SELECT value FROM ingest_state WHERE key='burns_offset'").get() as { value?: string } | undefined)?.value;

const tokens = (rawDb.prepare('SELECT COUNT(*) as c FROM normies').get() as { c: number }).c;
const burned = (rawDb.prepare('SELECT COUNT(*) as c FROM burned_tokens').get() as { c: number }).c;
const burns = (rawDb.prepare('SELECT COUNT(*) as c FROM burn_commitments').get() as { c: number }).c;
const customized = (rawDb.prepare('SELECT COUNT(*) as c FROM normies WHERE customized = 1').get() as { c: number }).c;
const errors = (rawDb.prepare("SELECT COUNT(*) as c FROM ingest_log WHERE status='error'").get() as { c: number }).c;
const ownerSkips = (rawDb.prepare("SELECT COUNT(*) as c FROM ingest_log WHERE status='owner_500'").get() as { c: number }).c;

const recent = rawDb
  .prepare("SELECT phase, status, token_id, message, ts FROM ingest_log ORDER BY id DESC LIMIT 5")
  .all() as Array<{ phase: string; status: string; token_id: number | null; message: string | null; ts: number }>;

console.log('=== INGEST STATUS ===');
console.log(`tokens          : ${tokens.toString().padStart(5)} / ${TOTAL}  (cursor=${cursor ?? '0'})`);
console.log(`customized      : ${customized}`);
console.log(`burned tokens   : ${burned}  (sweep_offset=${burnedOff ?? '0'})`);
console.log(`burn commits    : ${burns}  (sweep_offset=${burnsOff ?? '0'})`);
console.log(`token errors    : ${errors}`);
console.log(`owner 500 skips : ${ownerSkips}`);
console.log('--- recent log ---');
for (const r of recent) {
  console.log(`${new Date(r.ts * 1000).toISOString()} [${r.phase}/${r.status}] #${r.token_id ?? '-'} ${r.message ?? ''}`);
}
