CREATE TABLE `reminder_settings` (
	`user_id` varchar(36) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT false,
	`hour` tinyint NOT NULL DEFAULT 20,
	`last_sent_date` varchar(10),
	`sent_streak` tinyint DEFAULT 0 NOT NULL,
	CONSTRAINT `reminder_settings_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `reminder_settings` ADD CONSTRAINT `reminder_settings_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;