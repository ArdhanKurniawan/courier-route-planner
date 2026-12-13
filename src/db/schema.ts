import {
  bigint,
  boolean,
  customType,
  datetime,
  double,
  foreignKey,
  index,
  int,
  json,
  mysqlTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const depots = mysqlTable("depots", {
  id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  address: text("address"),
  latitude: double("latitude").notNull(),
  longitude: double("longitude").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  // UTC values are supplied by future application mutations, not DB defaults.
  createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
  updatedAt: datetime("updated_at", { mode: "date", fsp: 3 }).notNull(),
});

export const scenarios = mysqlTable(
  "scenarios",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    depotId: bigint("depot_id", { mode: "bigint" })
      .notNull()
      .references(() => depots.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    name: varchar("name", { length: 255 }).notNull(),
    distributionPattern: varchar("distribution_pattern", {
      length: 32,
    }).notNull(),
    customerCount: int("customer_count").notNull(),
    radiusMinM: int("radius_min_m"),
    radiusMaxM: int("radius_max_m"),
    generationSeed: bigint("generation_seed", { mode: "bigint" }),
    status: varchar("status", { length: 32 }).notNull().default("draft"),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 }).notNull(),
  },
  (table) => [index("scenarios_depot_id_idx").on(table.depotId)],
);

// Explicit per-column CI avoids inheriting a binary database default. The owner
// accepts accent-insensitive comparison too. Persisted application codes are uppercase.
const orderCode = customType<{ data: string }>({
  dataType: () =>
    "varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
});
export const orders = mysqlTable(
  "orders",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    scenarioId: bigint("scenario_id", { mode: "bigint" })
      .notNull()
      .references(() => scenarios.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    orderCode: orderCode("order_code").notNull(),
    customerName: varchar("customer_name", { length: 255 }).notNull(),
    address: text("address"),
    latitude: double("latitude").notNull(),
    longitude: double("longitude").notNull(),
    source: varchar("source", {
      length: 16,
      enum: ["manual", "dummy"],
    }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    updatedAt: datetime("updated_at", { mode: "date", fsp: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex("orders_scenario_code_unique").on(
      table.scenarioId,
      table.orderCode,
    ),
    index("orders_scenario_id_id_idx").on(table.scenarioId, table.id),
  ],
);

export const dummyOrderOperations = mysqlTable(
  "dummy_order_operations",
  {
    operationId: varchar("operation_id", { length: 36 }).primaryKey(),
    scenarioId: bigint("scenario_id", { mode: "bigint" }).notNull(),
    operationVersion: bigint("operation_version", { mode: "bigint" }).notNull(),
    // Terminal receipts retain their original Scenario ID without preventing deletion.
    activeScenarioId: bigint("active_scenario_id", {
      mode: "bigint",
    }).references(() => scenarios.id, {
      onDelete: "restrict",
      onUpdate: "restrict",
    }),
    requestHash: varchar("request_hash", { length: 64 }).notNull(),
    beforeHash: varchar("before_hash", { length: 64 }).notNull(),
    afterHash: varchar("after_hash", { length: 64 }),
    status: varchar("status", {
      length: 16,
      enum: [
        "pending",
        "committed",
        "commit_unknown",
        "rollback_unknown",
        "confirmed",
        "rolled_back",
      ],
    }).notNull(),
    savedCount: int("saved_count").notNull(),
    replacedCount: int("replaced_count").notNull(),
  },
  (table) => [
    uniqueIndex("dummy_order_ops_active_scenario_unique").on(
      table.activeScenarioId,
    ),
    uniqueIndex("dummy_order_ops_scenario_version_unique").on(
      table.scenarioId,
      table.operationVersion,
    ),
  ],
);

export const benchmarkCases = mysqlTable(
  "benchmark_cases",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    requestId: varchar("request_id", { length: 36 }).notNull(),
    scenarioId: bigint("scenario_id", { mode: "bigint" })
      .notNull()
      .references(() => scenarios.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    scenarioSnapshot: json("scenario_snapshot").notNull(),
    configuredCustomerCount: int("configured_customer_count").notNull(),
    actualOrderCount: int("actual_order_count").notNull(),
    pointCount: int("point_count").notNull(),
    inputVersion: varchar("input_version", { length: 64 }).notNull(),
    inputHash: varchar("input_hash", { length: 64 }).notNull(),
    frozenAt: datetime("frozen_at", { mode: "string", fsp: 3 }).notNull(),
    gitCommitSha: varchar("git_commit_sha", { length: 40 }),
  },
  (table) => [
    uniqueIndex("benchmark_cases_request_id_unique").on(table.requestId),
    index("benchmark_cases_scenario_id_idx").on(table.scenarioId),
  ],
);

export const benchmarkCasePoints = mysqlTable(
  "benchmark_case_points",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    caseId: bigint("case_id", { mode: "bigint" })
      .notNull()
      .references(() => benchmarkCases.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    nodeIndex: int("node_index").notNull(),
    kind: varchar("kind", { length: 8, enum: ["depot", "order"] }).notNull(),
    // Provenance is copied without an FK to the live Depot or Order.
    sourceId: bigint("source_id", { mode: "bigint" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    address: text("address"),
    latitude: double("latitude").notNull(),
    longitude: double("longitude").notNull(),
    orderCode: varchar("order_code", { length: 64 }),
    orderSource: varchar("order_source", {
      length: 16,
      enum: ["manual", "dummy"],
    }),
    depotActive: boolean("depot_active"),
  },
  (table) => [
    uniqueIndex("benchmark_case_points_node_unique").on(
      table.caseId,
      table.nodeIndex,
    ),
    uniqueIndex("benchmark_case_points_source_unique").on(
      table.caseId,
      table.kind,
      table.sourceId,
    ),
  ],
);

export const distanceMatrices = mysqlTable(
  "distance_matrices",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    benchmarkCaseId: bigint("benchmark_case_id", { mode: "bigint" })
      .notNull()
      .references(() => benchmarkCases.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    requestId: varchar("request_id", { length: 36 }).notNull(),
    version: varchar("version", { length: 64 }).notNull(),
    provider: varchar("provider", { length: 16, enum: ["osrm"] }).notNull(),
    profile: varchar("profile", { length: 64 }).notNull(),
    endpoint: text("endpoint").notNull(),
    unit: varchar("unit", { length: 16, enum: ["meter"] }).notNull(),
    directed: boolean("directed").notNull(),
    inputHash: varchar("input_hash", { length: 64 }).notNull(),
    matrixHash: varchar("matrix_hash", { length: 64 }).notNull(),
    pointCount: int("point_count").notNull(),
    zeroPairCount: int("zero_pair_count").notNull(),
    generatedAt: datetime("generated_at", { mode: "string", fsp: 3 }).notNull(),
    options: json("options_json").notNull(),
    nodeOrder: json("node_order_json").notNull(),
    matrix: json("distance_matrix_json").notNull(),
    snapping: json("snapping_json").notNull(),
    provenance: json("provenance_json").notNull(),
  },
  (table) => [
    uniqueIndex("distance_matrices_case_request_unique").on(
      table.benchmarkCaseId,
      table.requestId,
    ),
    index("distance_matrices_case_id_idx").on(table.benchmarkCaseId, table.id),
  ],
);

export const experiments = mysqlTable(
  "experiments",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    requestId: varchar("request_id", { length: 36 }).notNull(),
    benchmarkCaseId: bigint("benchmark_case_id", { mode: "bigint" })
      .notNull()
      .references(() => benchmarkCases.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    distanceMatrixId: bigint("distance_matrix_id", { mode: "bigint" })
      .notNull()
      .references(() => distanceMatrices.id, {
        onDelete: "restrict",
        onUpdate: "restrict",
      }),
    inputHash: varchar("input_hash", { length: 64 }).notNull(),
    matrixHash: varchar("matrix_hash", { length: 64 }).notNull(),
    algorithm: varchar("algorithm", {
      length: 16,
      enum: ["NN_2OPT"],
    }).notNull(),
    algorithmVersion: varchar("algorithm_version", { length: 64 }).notNull(),
    createdAt: datetime("created_at", { mode: "string", fsp: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex("experiments_request_id_unique").on(table.requestId),
    uniqueIndex("experiments_id_case_unique").on(
      table.id,
      table.benchmarkCaseId,
    ),
    index("experiments_benchmark_case_id_idx").on(table.benchmarkCaseId),
    index("experiments_distance_matrix_id_idx").on(table.distanceMatrixId),
  ],
);

export const experimentRuns = mysqlTable(
  "experiment_runs",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    experimentId: bigint("experiment_id", { mode: "bigint" }).notNull(),
    benchmarkCaseId: bigint("benchmark_case_id", { mode: "bigint" }).notNull(),
    requestId: varchar("request_id", { length: 36 }).notNull(),
    runNumber: int("run_number").notNull(),
    attemptNumber: int("attempt_number").notNull(),
    status: varchar("status", {
      length: 16,
      enum: ["succeeded", "failed"],
    }).notNull(),
    timingKind: varchar("timing_kind", {
      length: 32,
      enum: ["operational-demo"],
    }).notNull(),
    baselineDistanceM: double("baseline_distance_m"),
    hybridDistanceM: double("hybrid_distance_m"),
    distanceSavedM: double("distance_saved_m"),
    improvementPercentage: double("improvement_percentage"),
    executionTimeMs: double("execution_time_ms"),
    customerCount: int("customer_count"),
    visitedCustomerCount: int("visited_customer_count"),
    routeValid: boolean("route_valid"),
    twoOptPasses: int("two_opt_passes"),
    acceptedImprovements: int("accepted_improvements"),
    failureCode: varchar("failure_code", { length: 64 }),
    startedAt: datetime("started_at", { mode: "string", fsp: 3 }).notNull(),
    completedAt: datetime("completed_at", { mode: "string", fsp: 3 }).notNull(),
  },
  (table) => [
    uniqueIndex("experiment_runs_experiment_request_unique").on(
      table.experimentId,
      table.requestId,
    ),
    uniqueIndex("experiment_runs_attempt_unique").on(
      table.experimentId,
      table.runNumber,
      table.attemptNumber,
    ),
    uniqueIndex("experiment_runs_id_case_unique").on(
      table.id,
      table.benchmarkCaseId,
    ),
    index("experiment_runs_experiment_case_idx").on(
      table.experimentId,
      table.benchmarkCaseId,
    ),
    foreignKey({
      name: "experiment_runs_experiment_case_fk",
      columns: [table.experimentId, table.benchmarkCaseId],
      foreignColumns: [experiments.id, experiments.benchmarkCaseId],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
  ],
);

export const experimentRoutePoints = mysqlTable(
  "experiment_route_points",
  {
    experimentRunId: bigint("experiment_run_id", { mode: "bigint" }).notNull(),
    benchmarkCaseId: bigint("benchmark_case_id", { mode: "bigint" }).notNull(),
    routeKind: varchar("route_kind", {
      length: 16,
      enum: ["baseline", "hybrid"],
    }).notNull(),
    sequenceNumber: int("sequence_number").notNull(),
    nodeIndex: int("node_index").notNull(),
    distanceFromPreviousM: double("distance_from_previous_m"),
  },
  (table) => [
    primaryKey({
      name: "experiment_route_points_sequence_pk",
      columns: [table.experimentRunId, table.routeKind, table.sequenceNumber],
    }),
    index("experiment_route_points_run_case_idx").on(
      table.experimentRunId,
      table.benchmarkCaseId,
    ),
    index("experiment_route_points_case_node_idx").on(
      table.benchmarkCaseId,
      table.nodeIndex,
    ),
    foreignKey({
      name: "experiment_route_points_run_case_fk",
      columns: [table.experimentRunId, table.benchmarkCaseId],
      foreignColumns: [experimentRuns.id, experimentRuns.benchmarkCaseId],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
    foreignKey({
      name: "experiment_route_points_case_node_fk",
      columns: [table.benchmarkCaseId, table.nodeIndex],
      foreignColumns: [
        benchmarkCasePoints.caseId,
        benchmarkCasePoints.nodeIndex,
      ],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
  ],
);

// Formal artifacts use case-sensitive ASCII identities and keep their exact bytes.
const asciiLabel = customType<{ data: string }>({
  dataType: () => "varchar(64) CHARACTER SET ascii COLLATE ascii_bin",
});
const asciiUuid = customType<{ data: string }>({
  dataType: () => "char(36) CHARACTER SET ascii COLLATE ascii_bin",
});
const asciiDigest = customType<{ data: string }>({
  dataType: () => "char(64) CHARACTER SET ascii COLLATE ascii_bin",
});
const formalPayload = customType<{ data: Uint8Array }>({
  dataType: () => "mediumblob",
});

export const formalExperimentBatches = mysqlTable(
  "formal_experiment_batches",
  {
    id: bigint("id", { mode: "bigint" }).autoincrement().primaryKey(),
    batchId: asciiLabel("batch_id").notNull(),
    environmentRef: asciiUuid("environment_ref").notNull(),
    artifactSha256: asciiDigest("artifact_sha256").notNull(),
    recordVersion: varchar("record_version", { length: 64 }).notNull(),
    byteCount: int("artifact_byte_count", { unsigned: true }).notNull(),
    chunkCount: smallint("chunk_count", { unsigned: true }).notNull(),
    observedRecords: smallint("observed_record_count", { unsigned: true }).notNull(),
    tailBytes: int("tail_byte_count", { unsigned: true }).notNull(),
    status: varchar("status", {
      length: 16,
      enum: ["complete", "interrupted", "partial"],
    }).notNull(),
    startedAt: datetime("started_at", { mode: "string", fsp: 3 }).notNull(),
    completedAt: datetime("completed_at", { mode: "string", fsp: 3 }),
    importedAt: datetime("imported_at", { mode: "string", fsp: 3 }).notNull(),
    summary: json("summary_json").notNull(),
  },
  (table) => [
    uniqueIndex("formal_batches_execution_unique").on(table.batchId, table.environmentRef),
  ],
);

export const formalExperimentBatchDatasets = mysqlTable(
  "formal_experiment_batch_datasets",
  {
    batchPk: bigint("batch_pk", { mode: "bigint" }).notNull(),
    ordinal: smallint("dataset_ordinal", { unsigned: true }).notNull(),
    datasetId: asciiLabel("dataset_id").notNull(),
    role: varchar("role", { length: 16, enum: ["pilot", "evaluation"] }).notNull(),
    benchmarkCaseId: bigint("benchmark_case_id", { mode: "bigint" }).notNull(),
    distanceMatrixId: bigint("distance_matrix_id", { mode: "bigint" }).notNull(),
    inputHash: asciiDigest("input_hash").notNull(),
    matrixHash: asciiDigest("matrix_hash").notNull(),
  },
  (table) => [
    primaryKey({ name: "formal_datasets_pk", columns: [table.batchPk, table.ordinal] }),
    uniqueIndex("formal_datasets_identity_unique").on(table.batchPk, table.datasetId),
    index("formal_datasets_case_idx").on(table.benchmarkCaseId),
    index("formal_datasets_matrix_idx").on(table.distanceMatrixId),
    foreignKey({
      name: "formal_datasets_batch_fk",
      columns: [table.batchPk],
      foreignColumns: [formalExperimentBatches.id],
    }).onDelete("restrict").onUpdate("restrict"),
    foreignKey({
      name: "formal_datasets_case_fk",
      columns: [table.benchmarkCaseId],
      foreignColumns: [benchmarkCases.id],
    }).onDelete("restrict").onUpdate("restrict"),
    foreignKey({
      name: "formal_datasets_matrix_fk",
      columns: [table.distanceMatrixId],
      foreignColumns: [distanceMatrices.id],
    }).onDelete("restrict").onUpdate("restrict"),
  ],
);

export const formalExperimentArtifactChunks = mysqlTable(
  "formal_experiment_artifact_chunks",
  {
    batchPk: bigint("batch_pk", { mode: "bigint" }).notNull(),
    ordinal: smallint("chunk_ordinal", { unsigned: true }).notNull(),
    payload: formalPayload("payload").notNull(),
  },
  (table) => [
    primaryKey({ name: "formal_chunks_pk", columns: [table.batchPk, table.ordinal] }),
    foreignKey({
      name: "formal_chunks_batch_fk",
      columns: [table.batchPk],
      foreignColumns: [formalExperimentBatches.id],
    }).onDelete("restrict").onUpdate("restrict"),
  ],
);
