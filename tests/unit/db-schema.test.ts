// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/mysql-core";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("imports the schema without DB configuration or network", async () => {
  vi.stubEnv("DATABASE_URL", undefined);
  const network = vi.fn(() => {
    throw new Error("No network allowed");
  });
  vi.stubGlobal("fetch", network);
  try {
    const schema = await import("@/db/schema");
    expect(Object.keys(schema).sort()).toEqual([
      "benchmarkCasePoints",
      "benchmarkCases",
      "depots",
      "distanceMatrices",
      "dummyOrderOperations",
      "experimentRoutePoints",
      "experimentRuns",
      "experiments",
      "formalExperimentArtifactChunks",
      "formalExperimentBatchDatasets",
      "formalExperimentBatches",
      "orders",
      "scenarios",
    ]);
    expect(getTableName(schema.depots)).toBe("depots");
    expect(network).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("preserves benchmark history with restrictive foreign keys and unique source and node identities", async () => {
  const { benchmarkCases, benchmarkCasePoints, scenarios } =
    await import("@/db/schema");
  const header = getTableConfig(benchmarkCases);
  const points = getTableConfig(benchmarkCasePoints);

  for (const [table, column, parent] of [
    [header, "scenario_id", scenarios],
    [points, "case_id", benchmarkCases],
  ] as const) {
    expect(table.foreignKeys).toHaveLength(1);
    const [fk] = table.foreignKeys;
    expect(fk.reference().foreignTable).toBe(parent);
    expect(fk.reference().columns.map((key) => key.name)).toEqual([column]);
    expect(fk.onDelete).toBe("restrict");
    expect(fk.onUpdate).toBe("restrict");
  }
  expect(
    header.indexes
      .filter((entry) => entry.config.unique)
      .map(({ config }) =>
        config.columns.map((column) => ("name" in column ? column.name : null)),
      ),
  ).toEqual([["request_id"]]);
  expect(
    points.indexes
      .filter((entry) => entry.config.unique)
      .map(({ config }) =>
        config.columns.map((column) => ("name" in column ? column.name : null)),
      ),
  ).toEqual([
    ["case_id", "node_index"],
    ["case_id", "kind", "source_id"],
  ]);
  expect(benchmarkCases.id.getSQLType()).toBe("bigint");
  expect(benchmarkCasePoints.sourceId.getSQLType()).toBe("bigint");
  expect(benchmarkCasePoints.latitude.getSQLType()).toBe("double");
  expect(benchmarkCasePoints.longitude.getSQLType()).toBe("double");
});

it("scopes frozen distance matrices to a Benchmark Case with a restrictive foreign key", async () => {
  const { benchmarkCases, distanceMatrices } = await import("@/db/schema");
  const { foreignKeys, indexes } = getTableConfig(distanceMatrices);
  expect(foreignKeys).toHaveLength(1);
  const [fk] = foreignKeys;
  expect(fk.reference()).toMatchObject({
    columns: [distanceMatrices.benchmarkCaseId],
    foreignColumns: [benchmarkCases.id],
  });
  expect(fk.reference().foreignTable).toBe(benchmarkCases);
  expect(fk).toMatchObject({ onDelete: "restrict", onUpdate: "restrict" });
  expect(
    indexes.map(({ config }) => ({
      unique: config.unique,
      columns: config.columns.map((column) =>
        "name" in column ? column.name : null,
      ),
    })),
  ).toEqual([
    { unique: true, columns: ["benchmark_case_id", "request_id"] },
    { unique: false, columns: ["benchmark_case_id", "id"] },
  ]);
  expect(distanceMatrices.id.getSQLType()).toBe("bigint");
  expect(distanceMatrices.generatedAt.getSQLType()).toBe("datetime(3)");
  expect(distanceMatrices.matrix.getSQLType()).toBe("json");
});

it("ties each experiment to its frozen Benchmark Case and Distance Matrix", async () => {
  const { experiments } = await import("@/db/schema");
  expect(experiments).toBeDefined();
  const table = getTableConfig(experiments);

  expect(foreignKeyTargets(table)).toEqual([
    {
      columns: ["benchmark_case_id"],
      target: "benchmark_cases",
      targetColumns: ["id"],
      onDelete: "restrict",
      onUpdate: "restrict",
    },
    {
      columns: ["distance_matrix_id"],
      target: "distance_matrices",
      targetColumns: ["id"],
      onDelete: "restrict",
      onUpdate: "restrict",
    },
  ]);
  expect(keyColumns(table, true)).toEqual([
    ["request_id"],
    ["id", "benchmark_case_id"],
  ]);
  expect(keyColumns(table, false)).toEqual([
    ["benchmark_case_id"],
    ["distance_matrix_id"],
  ]);
  expect(experiments.id.getSQLType()).toBe("bigint");
  expect(experiments.createdAt.getSQLType()).toBe("datetime(3)");
  expect(experiments.algorithm.enumValues).toEqual(["NN_2OPT"]);
});

it("gives attempts independent replay and run identities scoped to the experiment", async () => {
  const { experimentRuns } = await import("@/db/schema");
  expect(experimentRuns).toBeDefined();
  const table = getTableConfig(experimentRuns);

  expect(keyColumns(table, true)).toEqual([
    ["experiment_id", "request_id"],
    ["experiment_id", "run_number", "attempt_number"],
    ["id", "benchmark_case_id"],
  ]);
  expect(keyColumns(table, false)).toEqual([
    ["experiment_id", "benchmark_case_id"],
  ]);
  expect(foreignKeyTargets(table)).toEqual([
    {
      columns: ["experiment_id", "benchmark_case_id"],
      target: "experiments",
      targetColumns: ["id", "benchmark_case_id"],
      onDelete: "restrict",
      onUpdate: "restrict",
    },
  ]);
});

it("represents failed attempts without synthetic metrics and preserves fractional success metrics", async () => {
  const { experimentRuns: runs } = await import("@/db/schema");
  expect(runs).toBeDefined();
  const measurementColumns = [
    runs.baselineDistanceM,
    runs.hybridDistanceM,
    runs.distanceSavedM,
    runs.improvementPercentage,
    runs.executionTimeMs,
  ];
  const diagnosticColumns = [
    runs.customerCount,
    runs.visitedCustomerCount,
    runs.routeValid,
    runs.twoOptPasses,
    runs.acceptedImprovements,
    runs.failureCode,
  ];

  expect(runs.status.enumValues).toEqual(["succeeded", "failed"]);
  expect(runs.timingKind.enumValues).toEqual(["operational-demo"]);
  for (const column of measurementColumns) {
    expect(column.getSQLType()).toBe("double");
  }
  for (const column of [...measurementColumns, ...diagnosticColumns]) {
    expect(column).toMatchObject({ notNull: false, hasDefault: false });
  }
});

it("scopes ordered route points to the run and its frozen case while allowing a repeated depot", async () => {
  const { experimentRoutePoints } = await import("@/db/schema");
  expect(experimentRoutePoints).toBeDefined();
  const table = getTableConfig(experimentRoutePoints);

  expect(
    table.primaryKeys.map(({ columns }) => columns.map(({ name }) => name)),
  ).toEqual([["experiment_run_id", "route_kind", "sequence_number"]]);
  expect(experimentRoutePoints.routeKind.enumValues).toEqual([
    "baseline",
    "hybrid",
  ]);
  expect(keyColumns(table, true)).toEqual([]);
  expect(keyColumns(table, false)).toEqual([
    ["experiment_run_id", "benchmark_case_id"],
    ["benchmark_case_id", "node_index"],
  ]);
  expect(foreignKeyTargets(table)).toEqual([
    {
      columns: ["experiment_run_id", "benchmark_case_id"],
      target: "experiment_runs",
      targetColumns: ["id", "benchmark_case_id"],
      onDelete: "restrict",
      onUpdate: "restrict",
    },
    {
      columns: ["benchmark_case_id", "node_index"],
      target: "benchmark_case_points",
      targetColumns: ["case_id", "node_index"],
      onDelete: "restrict",
      onUpdate: "restrict",
    },
  ]);
  expect(experimentRoutePoints.distanceFromPreviousM.getSQLType()).toBe(
    "double",
  );
  expect(experimentRoutePoints.distanceFromPreviousM.notNull).toBe(false);
});

function foreignKeyTargets({ foreignKeys }: ReturnType<typeof getTableConfig>) {
  return foreignKeys.map((key) => {
    const { columns, foreignColumns, foreignTable } = key.reference();
    return {
      columns: columns.map(({ name }) => name),
      target: getTableName(foreignTable),
      targetColumns: foreignColumns.map(({ name }) => name),
      onDelete: key.onDelete,
      onUpdate: key.onUpdate,
    };
  });
}

it("defines independent formal storage with explicit binary identity, ordinal keys and RESTRICT ancestry", async () => {
  const { formalExperimentBatches: batches, formalExperimentBatchDatasets: refs, formalExperimentArtifactChunks: chunks } =
    await import("@/db/schema");
  const header = getTableConfig(batches);
  const datasets = getTableConfig(refs);
  const payload = getTableConfig(chunks);
  expect(header.name).toBe("formal_experiment_batches");
  expect(batches.id.getSQLType()).toBe("bigint");
  expect(batches.id).toMatchObject({ primary: true, autoIncrement: true });
  expect(keyColumns(header, true)).toEqual([["batch_id", "environment_ref"]]);
  expect(batches.environmentRef.getSQLType()).toBe("char(36) CHARACTER SET ascii COLLATE ascii_bin");
  for (const label of [batches.batchId, refs.datasetId]) {
    expect(label.getSQLType()).toBe("varchar(64) CHARACTER SET ascii COLLATE ascii_bin");
  }
  for (const hash of [batches.artifactSha256, refs.inputHash, refs.matrixHash]) {
    expect(hash.getSQLType()).toBe("char(64) CHARACTER SET ascii COLLATE ascii_bin");
  }
  expect(batches.completedAt).toMatchObject({ notNull: false });
  expect([batches.startedAt, batches.completedAt, batches.importedAt].map((column) => column.getSQLType()))
    .toEqual(["datetime(3)", "datetime(3)", "datetime(3)"]);
  expect(batches.byteCount.getSQLType()).toBe("int unsigned");
  expect(batches.observedRecords.getSQLType()).toBe("smallint unsigned");
  expect(batches.chunkCount.getSQLType()).toBe("smallint unsigned");
  expect(chunks.payload.getSQLType()).toBe("mediumblob");
  expect(chunks.payload.notNull).toBe(true);
  expect(datasets.primaryKeys.map(({ columns }) => columns.map(({ name }) => name)))
    .toEqual([["batch_pk", "dataset_ordinal"]]);
  expect(payload.primaryKeys.map(({ columns }) => columns.map(({ name }) => name)))
    .toEqual([["batch_pk", "chunk_ordinal"]]);
  expect(keyColumns(datasets, true)).toEqual([["batch_pk", "dataset_id"]]);
  expect(keyColumns(datasets, false)).toEqual([["benchmark_case_id"], ["distance_matrix_id"]]);
  const restrict = (name: string, target: string) => ({
    columns: [name], target, targetColumns: ["id"], onDelete: "restrict", onUpdate: "restrict",
  });
  expect(foreignKeyTargets(datasets)).toEqual([
    restrict("batch_pk", "formal_experiment_batches"),
    restrict("benchmark_case_id", "benchmark_cases"),
    restrict("distance_matrix_id", "distance_matrices"),
  ]);
  expect(foreignKeyTargets(payload)).toEqual([restrict("batch_pk", "formal_experiment_batches")]);
});

it("appends only three formal tables and their keys to the frozen migration history", () => {
  const sql = readFileSync("drizzle/0007_formal_experiment_storage.sql", "utf8");
  const statements = sql.split("--> statement-breakpoint").map((statement) => statement.trim());
  expect(statements).toHaveLength(9);
  expect(statements.every((statement) =>
    /^(?:CREATE TABLE \x60formal_experiment_|CREATE INDEX \x60formal_datasets_|ALTER TABLE \x60formal_experiment_)/u.test(statement)))
    .toBe(true);
  expect(sql.match(/ON DELETE restrict ON UPDATE restrict/gu)).toHaveLength(4);
  const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
  expect(journal.entries.map(({ idx, tag }: { idx: number; tag: string }) => [idx, tag])).toEqual([
    [0, "0000_dear_rictor"], [1, "0001_scenarios"], [2, "0002_orders"],
    [3, "0003_dummy_order_operations"], [4, "0004_benchmark_cases"],
    [5, "0005_distance_matrices"], [6, "0006_optimization_results"], [7, "0007_formal_experiment_storage"],
  ]);
  const sha256 = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex").toUpperCase();
  expect(journal.entries.slice(0, 7).map(({ tag }: { tag: string }) => sha256("drizzle/" + tag + ".sql"))).toEqual([
    "557FBC895D535904F390F99CC3CC7B41B7E0659C1B155B205C1987D8BDB9BA29",
    "9162D5DC275FAB627E7511FF1075C4E5A40D30606E8D6BF07B379D1E227FD729",
    "78CA3EE6092934F6D6D1583F76FFF71FB0A546DC1921C99C87DF40D0F7A349A2",
    "37BF2A6115126B82FBA46214711F16B75814B752A22A5CEA3535FD5E62EBB4AB",
    "EEAE3260E989DD0F5AC70B6EF5A2FAC2257191B30CF557F08E368A0A92FCED54",
    "31ACBDB470FC6BC6D6FF92C61427934933F86CE5F0193D1AD7BDC973D694D5AD",
    "342832893427F3C857997F17ACF9110ADFF25FF3707F935A25BCB391DC5AEC74",
  ]);
  const prior = JSON.parse(readFileSync("drizzle/meta/0006_snapshot.json", "utf8"));
  const current = JSON.parse(readFileSync("drizzle/meta/0007_snapshot.json", "utf8"));
  expect(current.prevId).toBe(prior.id);
  expect(Object.keys(current.tables).filter((name) => !(name in prior.tables)).sort()).toEqual([
    "formal_experiment_artifact_chunks", "formal_experiment_batch_datasets", "formal_experiment_batches",
  ]);
  for (const [name, table] of Object.entries(prior.tables)) expect(current.tables[name]).toEqual(table);
});

function keyColumns(
  { indexes }: ReturnType<typeof getTableConfig>,
  unique: boolean,
) {
  return indexes
    .filter(({ config }) => config.unique === unique)
    .map(({ config }) =>
      config.columns.map((column) => ("name" in column ? column.name : null)),
    );
}

it("uses a real RESTRICT relationship so deleting a Depot cannot cascade through Scenarios", async () => {
  const { scenarios, depots } = await import("@/db/schema");
  const config = getTableConfig(scenarios);
  expect(config.foreignKeys).toHaveLength(1);
  const fk = config.foreignKeys[0];
  expect(fk.reference().foreignTable).toBe(depots);
  expect(fk.reference().columns.map((c) => c.name)).toEqual(["depot_id"]);
  expect(fk.onDelete).toBe("restrict");
  expect(fk.onUpdate).toBe("restrict");
});
