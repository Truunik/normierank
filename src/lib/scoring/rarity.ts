import type { TraitCategory } from '../normies/types';
import type { Dimension, ScoringContext } from './types';

export function traitKey(category: TraitCategory, value: string): string {
  return `${category}::${value}`;
}

export function buildTraitFrequency(
  rows: Array<{ traits: Record<TraitCategory, string> }>
): Map<string, number> {
  const counts = new Map<string, number>();
  const totals = new Map<TraitCategory, number>();
  for (const r of rows) {
    for (const [cat, val] of Object.entries(r.traits) as [TraitCategory, string][]) {
      counts.set(traitKey(cat, val), (counts.get(traitKey(cat, val)) ?? 0) + 1);
      totals.set(cat, (totals.get(cat) ?? 0) + 1);
    }
  }
  const freq = new Map<string, number>();
  for (const [k, c] of counts) {
    const cat = k.split('::')[0] as TraitCategory;
    const total = totals.get(cat) ?? 1;
    freq.set(k, c / total);
  }
  return freq;
}

const MAX_TRAITS = 8;
const MAX_LOG = -Math.log(1 / 10000);

export function rarityDimension(
  traits: Record<TraitCategory, string>,
  ctx: ScoringContext
): Dimension {
  let sumLogInv = 0;
  let rarest: { category: TraitCategory; value: string; frequency: number } | null = null;
  const breakdown: Record<string, number> = {};
  for (const [cat, val] of Object.entries(traits) as [TraitCategory, string][]) {
    const f = ctx.traitFrequency.get(traitKey(cat, val)) ?? 1 / ctx.totalLive;
    const lf = -Math.log(Math.max(f, 1 / ctx.totalLive));
    sumLogInv += lf;
    breakdown[`${cat} - ${val}`] = Number((f * 100).toFixed(2));
    if (!rarest || f < rarest.frequency) rarest = { category: cat, value: val, frequency: f };
  }
  const normalized = sumLogInv / (MAX_TRAITS * MAX_LOG);
  const score = Math.max(0, Math.min(25, normalized * 25));
  return {
    name: 'rarity',
    label: 'Rarity',
    value: Number(score.toFixed(2)),
    max: 25,
    evidence: {
      method: 'inverse log frequency, summed across 8 traits',
      rarestTrait: rarest,
      perTraitFrequencyPct: breakdown,
    },
  };
}
