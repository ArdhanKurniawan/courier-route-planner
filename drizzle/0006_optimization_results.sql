CREATE TABLE `experiment_route_points` (
	`experiment_run_id` bigint NOT NULL,
	`benchmark_case_id` bigint NOT NULL,
	`route_kind` varchar(16) NOT NULL,
	`sequence_number` int NOT NULL,
	`node_index` int NOT NULL,
	`distance_from_previous_m` double,
	CONSTRAINT `experiment_route_points_sequence_pk` PRIMARY KEY(`experiment_run_id`,`route_kind`,`sequence_number`)
);
--> statement-breakpoint
CREATE TABLE `experiment_runs` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`experiment_id` bigint NOT NULL,
	`benchmark_case_id` bigint NOT NULL,
	`request_id` varchar(36) NOT NULL,
	`run_number` int NOT NULL,
	`attempt_number` int NOT NULL,
	`status` varchar(16) NOT NULL,
	`timing_kind` varchar(32) NOT NULL,
	`baseline_distance_m` double,
	`hybrid_distance_m` double,
	`distance_saved_m` double,
	`improvement_percentage` double,
	`execution_time_ms` double,
	`customer_count` int,
	`visited_customer_count` int,
	`route_valid` boolean,
	`two_opt_passes` int,
	`accepted_improvements` int,
	`failure_code` varchar(64),
	`started_at` datetime(3) NOT NULL,
	`completed_at` datetime(3) NOT NULL,
	CONSTRAINT `experiment_runs_id` PRIMARY KEY(`id`),
	CONSTRAINT `experiment_runs_experiment_request_unique` UNIQUE(`experiment_id`,`request_id`),
	CONSTRAINT `experiment_runs_attempt_unique` UNIQUE(`experiment_id`,`run_number`,`attempt_number`),
	CONSTRAINT `experiment_runs_id_case_unique` UNIQUE(`id`,`benchmark_case_id`)
);
--> statement-breakpoint
CREATE TABLE `experiments` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`request_id` varchar(36) NOT NULL,
	`benchmark_case_id` bigint NOT NULL,
	`distance_matrix_id` bigint NOT NULL,
	`input_hash` varchar(64) NOT NULL,
	`matrix_hash` varchar(64) NOT NULL,
	`algorithm` varchar(16) NOT NULL,
	`algorithm_version` varchar(64) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `experiments_id` PRIMARY KEY(`id`),
	CONSTRAINT `experiments_request_id_unique` UNIQUE(`request_id`),
	CONSTRAINT `experiments_id_case_unique` UNIQUE(`id`,`benchmark_case_id`)
);
--> statement-breakpoint
CREATE INDEX `experiment_route_points_run_case_idx` ON `experiment_route_points` (`experiment_run_id`,`benchmark_case_id`);--> statement-breakpoint
CREATE INDEX `experiment_route_points_case_node_idx` ON `experiment_route_points` (`benchmark_case_id`,`node_index`);--> statement-breakpoint
CREATE INDEX `experiment_runs_experiment_case_idx` ON `experiment_runs` (`experiment_id`,`benchmark_case_id`);--> statement-breakpoint
CREATE INDEX `experiments_benchmark_case_id_idx` ON `experiments` (`benchmark_case_id`);--> statement-breakpoint
CREATE INDEX `experiments_distance_matrix_id_idx` ON `experiments` (`distance_matrix_id`);--> statement-breakpoint
ALTER TABLE `experiments` ADD CONSTRAINT `experiments_benchmark_case_id_benchmark_cases_id_fk` FOREIGN KEY (`benchmark_case_id`) REFERENCES `benchmark_cases`(`id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `experiments` ADD CONSTRAINT `experiments_distance_matrix_id_distance_matrices_id_fk` FOREIGN KEY (`distance_matrix_id`) REFERENCES `distance_matrices`(`id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `experiment_runs` ADD CONSTRAINT `experiment_runs_experiment_case_fk` FOREIGN KEY (`experiment_id`,`benchmark_case_id`) REFERENCES `experiments`(`id`,`benchmark_case_id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `experiment_route_points` ADD CONSTRAINT `experiment_route_points_run_case_fk` FOREIGN KEY (`experiment_run_id`,`benchmark_case_id`) REFERENCES `experiment_runs`(`id`,`benchmark_case_id`) ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE `experiment_route_points` ADD CONSTRAINT `experiment_route_points_case_node_fk` FOREIGN KEY (`benchmark_case_id`,`node_index`) REFERENCES `benchmark_case_points`(`case_id`,`node_index`) ON DELETE restrict ON UPDATE restrict;
