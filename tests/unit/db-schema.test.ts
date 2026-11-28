// @vitest-environment node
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
