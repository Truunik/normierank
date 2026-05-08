export type TraitCategory =
  | 'Type'
  | 'Gender'
  | 'Age'
  | 'Hair Style'
  | 'Facial Feature'
  | 'Eyes'
  | 'Expression'
  | 'Accessory';

export const TRAIT_CATEGORIES: TraitCategory[] = [
  'Type',
  'Gender',
  'Age',
  'Hair Style',
  'Facial Feature',
  'Eyes',
  'Expression',
  'Accessory',
];

export interface TraitAttribute {
  trait_type: string;
  value: string | number;
  display_type?: string;
}

export interface TraitsResponse {
  raw: string;
  attributes: TraitAttribute[];
}

export interface MetadataResponse {
  name: string;
  description?: string;
  image?: string;
  animation_url?: string;
  attributes: TraitAttribute[];
}

export interface OwnerResponse {
  tokenId: string;
  owner: string;
}

export interface CanvasInfoResponse {
  actionPoints: number;
  level: number;
  customized: boolean;
  delegate: string | null;
  delegateSetBy: string | null;
}

export interface BurnCommitmentResponse {
  commitId: string;
  owner: string;
  receiverTokenId: string | number;
  tokenCount: number;
  transferredActionPoints?: string | number;
  actionPoints?: number;
  burnPercent?: number;
  pixelCounts?: string;
  blockNumber: string | number;
  timestamp: string | number;
  txHash?: string;
  revealed: boolean;
  totalActions?: string | number;
  expired?: boolean;
  revealBlockNumber?: string | number;
  revealTimestamp?: string | number;
  revealTxHash?: string;
  burnedTokens?: number[];
}

export interface BurnedTokenResponse {
  tokenId: string | number;
  commitId: string;
  pixelCount: number;
  blockNumber: string | number;
  txHash?: string;
  timestamp?: string | number;
  commitment?: BurnCommitmentResponse;
}

export interface TransformVersionResponse {
  version: number;
  changeCount: number;
  newPixelCount: number;
  transformer: string;
  blockNumber: string | number;
  timestamp: string | number;
}

export interface CanvasStatusResponse {
  paused: boolean;
  maxBurnPercent: number;
  tierThresholds: number[];
  tierMinPercents: number[];
}

export interface HistoryStatsResponse {
  totalBurnCommitments: number;
  totalBurnedTokens: number;
  totalTransforms: number;
  totalActionPointsDistributed: number;
}

export interface ParsedMetadata {
  traits: Record<TraitCategory, string>;
  level: number;
  pixelCount: number;
  actionPoints: number;
  customized: boolean;
  raw: TraitAttribute[];
}

export function parseAttributes(attrs: TraitAttribute[]): ParsedMetadata {
  const traits = {} as Record<TraitCategory, string>;
  let level = 0;
  let pixelCount = 0;
  let actionPoints = 0;
  let customized = false;
  for (const a of attrs) {
    switch (a.trait_type) {
      case 'Level':
        level = Number(a.value);
        break;
      case 'Pixel Count':
        pixelCount = Number(a.value);
        break;
      case 'Action Points':
        actionPoints = Number(a.value);
        break;
      case 'Customized':
        customized = String(a.value).toLowerCase() === 'yes';
        break;
      default:
        if (TRAIT_CATEGORIES.includes(a.trait_type as TraitCategory)) {
          traits[a.trait_type as TraitCategory] = String(a.value);
        }
    }
  }
  return { traits, level, pixelCount, actionPoints, customized, raw: attrs };
}
