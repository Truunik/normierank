import { hammingDistance, PIXEL_COUNT } from '../normies/pixels';
import type { Dimension } from './types';

export function driftDimension(
  customized: boolean,
  original: Buffer | null,
  current: Buffer | null
): Dimension {
  if (!customized || !original || !current) {
    return {
      name: 'drift',
      label: 'Drift',
      value: 12,
      max: 25,
      evidence: { customized, reason: 'untouched original — neutral score' },
    };
  }
  const distance = hammingDistance(original, current);
  const driftRatio = distance / PIXEL_COUNT;
  const bonus = Math.min(13, driftRatio * 100);
  const value = Number((12 + bonus).toFixed(2));
  return {
    name: 'drift',
    label: 'Drift',
    value,
    max: 25,
    evidence: {
      customized: true,
      pixelsChanged: distance,
      driftPct: Number((driftRatio * 100).toFixed(2)),
      method: 'Hamming distance current vs original, capped at +13 above neutral',
    },
  };
}
