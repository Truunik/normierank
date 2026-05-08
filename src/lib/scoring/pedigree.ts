import type { Dimension, ScoringContext } from './types';

const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

export function pedigreeDimension(owner: string, ctx: ScoringContext): Dimension {
  if (!owner || owner === ZERO_ADDR) {
    return {
      name: 'pedigree',
      label: 'Pedigree',
      value: 0,
      max: 25,
      evidence: { owner, reason: 'no current owner (burned or unowned)' },
    };
  }
  const holdings = ctx.holderCounts.get(owner.toLowerCase()) ?? 1;
  const isWhale = holdings >= ctx.whaleThreshold;
  let score: number;
  if (holdings === 1) score = 13;
  else if (holdings <= 5) score = 18;
  else if (holdings <= 20) score = 24;
  else score = 22;
  return {
    name: 'pedigree',
    label: 'Pedigree',
    value: score,
    max: 25,
    evidence: {
      owner,
      holdings,
      isWhale,
      whaleThreshold: ctx.whaleThreshold,
      band:
        holdings === 1
          ? 'singleton'
          : holdings <= 5
            ? 'collector'
            : holdings <= 20
              ? 'serious collector'
              : 'whale',
    },
  };
}
