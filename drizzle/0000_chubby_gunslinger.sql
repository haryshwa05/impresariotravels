CREATE TABLE `enquiries` (
	`id` text PRIMARY KEY NOT NULL,
	`added` integer NOT NULL,
	`customer` text NOT NULL,
	`status` text DEFAULT 'New' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `portal` (
	`id` integer PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`content` text
);
