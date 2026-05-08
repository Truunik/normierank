import type { TraitCategory } from '../normies/types';
import { rarityDimension } from './rarity';
import { pedigreeDimension } from './pedigree';
import { driftDimension } from './drift';
import { yieldDimension } from './yield';
import type { NormieScore, ScoringContext, Dimension } from './types';

export interface ScoreInput {
  id: number;
  traits: Record<TraitCategory, string>;
  owner: string;
  level: number;
  actionPoints: number;
  pixelCount: number;
  customized: boolean;
  originalPixels: Buffer | null;
  currentPixels: Buffer | null;
}

export function scoreNormie(input: ScoreInput, ctx: ScoringContext): NormieScore {
  const dimensions: Dimension[] = [
    rarityDimension(input.traits, ctx),
    pedigreeDimension(input.owner, ctx),
    driftDimension(input.customized, input.originalPixels, input.currentPixels),
    yieldDimension(input.level, input.actionPoints, input.pixelCount, ctx),
  ];
  const score = dimensions.reduce((acc, d) => acc + d.value, 0);
  return {
    id: input.id,
    score: Number(score.toFixed(2)),
    dimensions,
  };
}

export type { NormieScore, ScoringContext, Dimension } from './types';
export { buildTraitFrequency } from './rarity';
