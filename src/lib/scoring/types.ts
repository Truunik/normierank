export type DimensionName = 'rarity' | 'pedigree' | 'drift' | 'ap_yield';

export interface Dimension {
  name: DimensionName;
  label: string;
  value: number;
  max: number;
  evidence: Record<string, unknown>;
}

export interface NormieScore {
  id: number;
  score: number;
  dimensions: Dimension[];
}

export interface ScoringContext {
  totalLive: number;
  traitFrequency: Map<string, number>;
  holderCounts: Map<string, number>;
  tierThresholds: number[];
  tierMinPercents: number[];
  whaleThreshold: number;
}
