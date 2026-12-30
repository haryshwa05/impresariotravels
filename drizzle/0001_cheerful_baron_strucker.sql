CREATE TABLE `limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`reset` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `enquiries` ADD `alert` text DEFAULT 'off' NOT NULL;