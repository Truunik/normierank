import type { Dimension, ScoringContext } from './types';

function tierIndex(pixelCount: number, thresholds: number[]): number {
  let i = 0;
  for (const t of thresholds) {
    if (pixelCount >= t) i++;
    else break;
  }
  return i;
}

export function yieldDimension(
  level: number,
  actionPoints: number,
  pixelCount: number,
  ctx: ScoringContext
): Dimension {
  const tier = tierIndex(pixelCount, ctx.tierThresholds);
  const tierBonus = ctx.tierMinPercents[tier] ?? 0;

  const levelComp = Math.min(10, Math.max(0, (level - 1) * 2 + 2));
  const apComp = Math.min(7, Math.log10(actionPoints + 1) * 3);
  const pixelComp = Math.min(8, tierBonus * 2.5);

  const value = Number((levelComp + apComp + pixelComp).toFixed(2));
  return {
    name: 'ap_yield',
    label: 'AP Yield',
    value,
    max: 25,
    evidence: {
      level,
      actionPoints,
      pixelCount,
      burnTier: tier,
      tierMinPercent: tierBonus,
      components: { levelComp, apComp, pixelComp },
    },
  };
}
