import { rawDb } from '../db/client';
import type { TraitCategory } from '../normies/types';
import { buildTraitFrequency } from './rarity';
import type { ScoringContext, ScoreInput } from './index';

const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

export interface NormieRow {
  id: number;
  traits: string;
  owner: string;
  level: number;
  action_points: number;
  customized: number;
  pixel_count: number;
  original_pixels: Buffer | null;
  current_pixels: Buffer | null;
}

export function loadAllNormies(): NormieRow[] {
  return rawDb
    .prepare(
      'SELECT id, traits, owner, level, action_points, customized, pixel_count, original_pixels, current_pixels FROM normies'
    )
    .all() as NormieRow[];
}

export function rowToScoreInput(row: NormieRow): ScoreInput {
  return {
    id: row.id,
    traits: JSON.parse(row.traits) as Record<TraitCategory, string>,
    owner: row.owner,
    level: row.level,
    actionPoints: row.action_points,
    pixelCount: row.pixel_count,
    customized: !!row.customized,
    originalPixels: row.original_pixels,
    currentPixels: row.current_pixels,
  };
}

export function buildScoringContext(rows: NormieRow[]): ScoringContext {
  const inputs = rows.map(rowToScoreInput);
  const live = inputs.filter((r) => r.owner !== ZERO_ADDR);
  const traitFrequency = buildTraitFrequency(live);
  const holderCounts = new Map<string, number>();
  for (const r of live) {
    const key = r.owner.toLowerCase();
    holderCounts.set(key, (holderCounts.get(key) ?? 0) + 1);
  }
  return {
    totalLive: live.length,
    traitFrequency,
    holderCounts,
    tierThresholds: [490, 890],
    tierMinPercents: [1, 2, 3],
    whaleThreshold: 10,
  };
}
