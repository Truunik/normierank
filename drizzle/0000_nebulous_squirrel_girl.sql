CREATE TABLE `burn_commitments` (
	`commit_id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`receiver_token_id` integer NOT NULL,
	`token_count` integer NOT NULL,
	`action_points` integer NOT NULL,
	`burn_percent` integer NOT NULL,
	`committed_ts` integer NOT NULL,
	`revealed_ts` integer,
	`revealed` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_burns_owner` ON `burn_commitments` (`owner`);--> statement-breakpoint
CREATE INDEX `idx_burns_receiver` ON `burn_commitments` (`receiver_token_id`);--> statement-breakpoint
CREATE TABLE `burned_tokens` (
	`token_id` integer PRIMARY KEY NOT NULL,
	`commit_id` text NOT NULL,
	`pixel_count` integer NOT NULL,
	`block_number` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ingest_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ts` integer NOT NULL,
	`phase` text NOT NULL,
	`token_id` integer,
	`status` text NOT NULL,
	`message` text
);
--> statement-breakpoint
CREATE INDEX `idx_ingest_log_phase` ON `ingest_log` (`phase`);--> statement-breakpoint
CREATE TABLE `ingest_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `normies` (
	`id` integer PRIMARY KEY NOT NULL,
	`traits` text NOT NULL,
	`traits_binary` text NOT NULL,
	`owner` text NOT NULL,
	`level` integer NOT NULL,
	`action_points` integer NOT NULL,
	`customized` integer NOT NULL,
	`pixel_count` integer NOT NULL,
	`delegate` text,
	`delegate_set_by` text,
	`original_pixels` blob,
	`current_pixels` blob,
	`ingested_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_normies_owner` ON `normies` (`owner`);--> statement-breakpoint
CREATE INDEX `idx_normies_customized` ON `normies` (`customized`);--> statement-breakpoint
CREATE TABLE `trait_rarity` (
	`category` text NOT NULL,
	`value` text NOT NULL,
	`count` integer NOT NULL,
	`frequency` real NOT NULL,
	PRIMARY KEY(`category`, `value`)
);
--> statement-breakpoint
CREATE TABLE `transforms` (
	`normie_id` integer NOT NULL,
	`version` integer NOT NULL,
	`change_count` integer NOT NULL,
	`new_pixel_count` integer NOT NULL,
	`transformer` text NOT NULL,
	`block_number` integer NOT NULL,
	`timestamp` integer NOT NULL,
	PRIMARY KEY(`normie_id`, `version`)
);
--> statement-breakpoint
CREATE INDEX `idx_transforms_transformer` ON `transforms` (`transformer`);--> statement-breakpoint
CREATE TABLE `twins` (
	`normie_id` integer NOT NULL,
	`twin_id` integer NOT NULL,
	`similarity` real NOT NULL,
	`kind` text NOT NULL,
	`rank` integer NOT NULL,
	PRIMARY KEY(`normie_id`, `twin_id`, `kind`)
);
