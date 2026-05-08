import { sqliteTable, integer, text, real, blob, primaryKey, index } from 'drizzle-orm/sqlite-core';

export const normies = sqliteTable(
  'normies',
  {
    id: integer('id').primaryKey(),
    traits: text('traits').notNull(),
    traitsBinary: text('traits_binary').notNull(),
    owner: text('owner').notNull(),
    level: integer('level').notNull(),
    actionPoints: integer('action_points').notNull(),
    customized: integer('customized', { mode: 'boolean' }).notNull(),
    pixelCount: integer('pixel_count').notNull(),
    delegate: text('delegate'),
    delegateSetBy: text('delegate_set_by'),
    originalPixels: blob('original_pixels', { mode: 'buffer' }),
    currentPixels: blob('current_pixels', { mode: 'buffer' }),
    ingestedAt: integer('ingested_at').notNull(),
  },
  (t) => [index('idx_normies_owner').on(t.owner), index('idx_normies_customized').on(t.customized)]
);

export const traitRarity = sqliteTable(
  'trait_rarity',
  {
    category: text('category').notNull(),
    value: text('value').notNull(),
    count: integer('count').notNull(),
    frequency: real('frequency').notNull(),
  },
  (t) => [primaryKey({ columns: [t.category, t.value] })]
);

export const transforms = sqliteTable(
  'transforms',
  {
    normieId: integer('normie_id').notNull(),
    version: integer('version').notNull(),
    changeCount: integer('change_count').notNull(),
    newPixelCount: integer('new_pixel_count').notNull(),
    transformer: text('transformer').notNull(),
    blockNumber: integer('block_number').notNull(),
    timestamp: integer('timestamp').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.normieId, t.version] }),
    index('idx_transforms_transformer').on(t.transformer),
  ]
);

export const burnCommitments = sqliteTable(
  'burn_commitments',
  {
    commitId: text('commit_id').primaryKey(),
    owner: text('owner').notNull(),
    receiverTokenId: integer('receiver_token_id').notNull(),
    tokenCount: integer('token_count').notNull(),
    actionPoints: integer('action_points').notNull(),
    burnPercent: integer('burn_percent').notNull(),
    committedTs: integer('committed_ts').notNull(),
    revealedTs: integer('revealed_ts'),
    revealed: integer('revealed', { mode: 'boolean' }).notNull(),
  },
  (t) => [
    index('idx_burns_owner').on(t.owner),
    index('idx_burns_receiver').on(t.receiverTokenId),
  ]
);

export const burnedTokens = sqliteTable('burned_tokens', {
  tokenId: integer('token_id').primaryKey(),
  commitId: text('commit_id').notNull(),
  pixelCount: integer('pixel_count').notNull(),
  blockNumber: integer('block_number').notNull(),
});

export const twins = sqliteTable(
  'twins',
  {
    normieId: integer('normie_id').notNull(),
    twinId: integer('twin_id').notNull(),
    similarity: real('similarity').notNull(),
    kind: text('kind', { enum: ['current_to_original', 'original_to_current', 'original_to_original'] }).notNull(),
    rank: integer('rank').notNull(),
  },
  (t) => [primaryKey({ columns: [t.normieId, t.twinId, t.kind] })]
);

export const ingestState = sqliteTable('ingest_state', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const ingestLog = sqliteTable(
  'ingest_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ts: integer('ts').notNull(),
    phase: text('phase').notNull(),
    tokenId: integer('token_id'),
    status: text('status').notNull(),
    message: text('message'),
  },
  (t) => [index('idx_ingest_log_phase').on(t.phase)]
);

export type Normie = typeof normies.$inferSelect;
export type NewNormie = typeof normies.$inferInsert;
export type Transform = typeof transforms.$inferSelect;
export type BurnCommitment = typeof burnCommitments.$inferSelect;
export type Twin = typeof twins.$inferSelect;
