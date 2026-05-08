import { loadAllNormies, rowToScoreInput, buildScoringContext } from '../src/lib/scoring/context';
import { scoreNormie } from '../src/lib/scoring';

const rows = loadAllNormies();
console.log(`scoring ${rows.length} ingested normies...`);
const ctx = buildScoringContext(rows);
console.log(
  `context: live=${ctx.totalLive} unique-traits=${ctx.traitFrequency.size} unique-holders=${ctx.holderCounts.size}`
);

const ranked = rows
  .map(rowToScoreInput)
  .map((i) => scoreNormie(i, ctx))
  .sort((a, b) => b.score - a.score);

for (const r of ranked.slice(0, 10)) {
  console.log(
    `#${r.id.toString().padStart(4)} score=${r.score.toFixed(2).padStart(6)} ` +
      r.dimensions.map((d) => `${d.label}:${d.value}`).join(' ')
  );
}

if (ranked.length > 0) {
  console.log('\n--- top normie evidence breakdown ---');
  console.log(JSON.stringify(ranked[0], null, 2));
}
