CREATE TABLE `formal_experiment_artifact_chunks` (
	`batch_pk` bigint NOT NULL,
	`chunk_ordinal` smallint unsigned NOT NULL,
	`payload` mediumblob NOT NULL,
	CONSTRAINT `formal_chunks_pk` PRIMARY KEY(`batch_pk`,`chunk_ordinal`)
);
--> statement-breakpoint
CREATE TABLE `formal_experiment_batch_datasets` (
	`batch_pk` bigint NOT NULL,
	`dataset_ordinal` smallint unsigned NOT NULL,
	`dataset_id` varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`role` varchar(16) NOT NULL,
	`benchmark_case_id` bigint NOT NULL,
	`distance_matrix_id` bigint NOT NULL,
	`input_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`matrix_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	CONSTRAINT `formal_datasets_pk` PRIMARY KEY(`batch_pk`,`dataset_ordinal`),
	CONSTRAINT `formal_datasets_identity_unique` UNIQUE(`batch_pk`,`dataset_id`)
);
--> statement-breakpoint
CREATE TABLE `formal_experiment_batches` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`batch_id` varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`environment_ref` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`artifact_sha256` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
	`record_version` varchar(64) NOT NULL,
	`artifact_byte_count` int unsigned NOT NULL,
	`chunk_count` smallint unsigned NOT NULL,
	`observed_record_count` smallint unsigned NOT NULL,
	`tail_byte_count` int unsigned NOT NULL,
	`status` varchar(16) NOT NULL,
	`started_at` datetime(3) NOT NULL,
	`completed_at` datetime(3),
	`imported_at` datetime(3) NOT NULL,
	`summary_json` json NOT NULL,
	CONSTRAINT `formal_experiment_batches_id` PRIMARY KEY(`id`),
	CONSTRAINT `formal_batches_execution_unique` UNIQUE(`batch_id`,`environment_ref`)
);
--> statement-breakpoint
ALTER TABLE `formal_experiment_artifact_chunks` ADD CONSTRAINT `formal_chunks_batch_fk` FOREIGN KEY (`batch_pk`) REFERENCES `formal_experiment_batches`(`id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `formal_experiment_batch_datasets` ADD CONSTRAINT `formal_datasets_batch_fk` FOREIGN KEY (`batch_pk`) REFERENCES `formal_experiment_batches`(`id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `formal_experiment_batch_datasets` ADD CONSTRAINT `formal_datasets_case_fk` FOREIGN KEY (`benchmark_case_id`) REFERENCES `benchmark_cases`(`id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `formal_experiment_batch_datasets` ADD CONSTRAINT `formal_datasets_matrix_fk` FOREIGN KEY (`distance_matrix_id`) REFERENCES `distance_matrices`(`id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
CREATE INDEX `formal_datasets_case_idx` ON `formal_experiment_batch_datasets` (`benchmark_case_id`);--> statement-breakpoint
CREATE INDEX `formal_datasets_matrix_idx` ON `formal_experiment_batch_datasets` (`distance_matrix_id`);