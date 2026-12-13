import { describe, expect, it } from "vitest";
import { encodeFormalCsvCell, exportFormalAttemptsCsv } from "@/application/optimization/formal-attempt-csv";
import type { FormalHistoryDetail } from "@/lib/validation/formal-history";

type Attempt = FormalHistoryDetail["attempts"][number];
type Dataset = FormalHistoryDetail["datasets"][number];

const pilot: Dataset = {
  datasetId: "synthetic-pilot",
  role: "pilot",
  benchmarkCaseId: "9007199254740993",
  distanceMatrixId: "9007199254740994",
  inputHash: "1".repeat(64),
  matrixHash: "2".repeat(64),
  actualOrderCount: 10,
  matrixGeneratedAt: "2026-11-29T07:18:12.310Z",
};
const evaluation: Dataset = {
  ...pilot,
  datasetId: "synthetic-eval",
  role: "evaluation",
  benchmarkCaseId: "9007199254740995",
  distanceMatrixId: "9007199254740996",
  inputHash: "3".repeat(64),
  matrixHash: "4".repeat(64),
  actualOrderCount: 25,
};
const succeeded: Attempt = {
  datasetId: pilot.datasetId,
  runOrdinal: 1,
  runRole: "measured",
  status: "succeeded",
  reason: null,
  elapsedMs: 0.12345678901234567,
  result: {
    baseline: { totalDistanceM: 8123.125000000001 },
    hybrid: { totalDistanceM: 8000.012500000001 },
    distanceSavedM: 123.11250000000018,
    improvementPercentage: 1.515580518581213,
    routeValid: true,
  },
};
const unexecuted: Attempt = {
  ...succeeded, status: "unexecuted", reason: null, elapsedMs: null, result: null,
};

function detail(
  attempts: Attempt[] = [succeeded],
  datasets: Dataset[] = [pilot],
  status: FormalHistoryDetail["status"] = "complete",
): FormalHistoryDetail {
  const good = attempts.filter(({ status }) => status === "succeeded").length;
  const failed = attempts.filter(({ status }) => status === "failed").length;
  const actual = good + failed;
  return {
    identity: { batchId: "synthetic-batch", environmentRef: "9f027575-664b-42d0-a16a-a2725297dfeb" },
    status,
    evidence: "snapshot-and-routes-verified",
    counts: { planned: attempts.length, actual, succeeded: good, failed, incomplete: attempts.length - actual },
    startedAt: "2026-11-29T07:25:12.310Z",
    completedAt: status === "partial" ? null : "2026-11-29T07:25:12.311Z",
    provider: "just-routing",
    profile: "driving",
    algorithmVersion: "nn-two-opt/v1",
    timingKind: "performance.now",
    datasets,
    attempts,
  };
}

const columns = "batch_id,environment_ref,batch_status,dataset_id,dataset_role,run_ordinal,run_role,status,reason,evidence,actual_order_count,benchmark_case_id,distance_matrix_id,input_hash,matrix_hash,provider,profile,matrix_generated_at,algorithm_version,timing_kind,baseline_nn_m,hybrid_m,saved_m,improvement_percent,elapsed_ms,route_valid,provider_attribution,road_data_attribution";

describe("formal attempt CSV", () => {
  it("exports the fixed header and one raw row with exact composite and BIGINT identities", () => {
    const source = detail();
    const original = JSON.stringify(source);
    const { csv, filename } = exportFormalAttemptsCsv(Object.freeze(source));
    expect(filename).toBe("formal-attempts-synthetic-batch-9f027575-664b-42d0-a16a-a2725297dfeb.csv");
    expect(csv).toBe([
      columns,
      [
        "synthetic-batch", "9f027575-664b-42d0-a16a-a2725297dfeb", "complete", "synthetic-pilot", "pilot", "1",
        "measured", "succeeded", "", "snapshot-and-routes-verified", "10", "9007199254740993", "9007199254740994",
        "1".repeat(64), "2".repeat(64), "just-routing", "driving", "2026-11-29T07:18:12.310Z", "nn-two-opt/v1", "performance.now",
        "8123.125000000001", "8000.012500000001", "123.11250000000018", "1.515580518581213", "0.12345678901234566", "true",
        "Distance matrix data was obtained using the JustRouting API (https://justrouting.tech).",
        '"© OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)"',
      ].join(","),
      "",
    ].join("\r\n"));
    expect(JSON.stringify(source)).toBe(original);
    expect(exportFormalAttemptsCsv(source).csv).toBe(csv);
  });

  it("joins each canonical slot to its dataset regardless of dataset array order", () => {
    const late = { ...unexecuted, datasetId: evaluation.datasetId };
    const attempts: Attempt[] = [
      { ...succeeded, runRole: "warm-up" },
      { ...succeeded, runOrdinal: 2, status: "failed", reason: "DETERMINISM_MISMATCH" },
      { ...succeeded, runOrdinal: 3 },
      { ...succeeded, datasetId: evaluation.datasetId, runRole: "warm-up", runOrdinal: 4 },
      { ...late, status: "incomplete", reason: "INTERRUPTED", runOrdinal: 5 },
      { ...late, runOrdinal: 6 },
    ];
    const { csv } = exportFormalAttemptsCsv(detail(attempts, [evaluation, pilot], "interrupted"));
    const rows = csv.trimEnd().split("\r\n").slice(1);
    expect(rows).toHaveLength(6);
    expect(rows.map(row => row.split(",").slice(3, 9))).toEqual([
      ["synthetic-pilot", "pilot", "1", "warm-up", "succeeded", ""],
      ["synthetic-pilot", "pilot", "2", "measured", "failed", "DETERMINISM_MISMATCH"],
      ["synthetic-pilot", "pilot", "3", "measured", "succeeded", ""],
      ["synthetic-eval", "evaluation", "4", "warm-up", "succeeded", ""],
      ["synthetic-eval", "evaluation", "5", "measured", "incomplete", "INTERRUPTED"],
      ["synthetic-eval", "evaluation", "6", "measured", "unexecuted", ""],
    ]);
    expect(rows[1].split(",").slice(20, 26)).toEqual([
      "8123.125000000001", "8000.012500000001", "123.11250000000018", "1.515580518581213", "0.12345678901234566", "true",
    ]);
    expect(rows[4].split(",").slice(10, 13)).toEqual(["25", "9007199254740995", "9007199254740996"]);
    expect(rows[5].split(",").slice(20, 26)).toEqual(["", "", "", "", "", ""]);
  });

  it.each(["unknown", "unexecuted"] as const)("exports a partial batch's %s slot with empty metrics", (status) => {
    const source = detail([{ ...unexecuted, status }], [pilot], "partial");
    const { csv } = exportFormalAttemptsCsv(source);
    const [, row, ending] = csv.split("\r\n");
    expect(ending).toBe("");
    expect(row.split(",").slice(7, 10)).toEqual([status, "", "snapshot-and-routes-verified"]);
    expect(row.split(",").slice(20, 26)).toEqual(["", "", "", "", "", ""]);
  });

  it("keeps recorded zeros, absent improvement and the selected provider's attribution", () => {
    const source = detail([{ ...succeeded, elapsedMs: 0, result: {
      baseline: { totalDistanceM: 0 }, hybrid: { totalDistanceM: 0 },
      distanceSavedM: 0, improvementPercentage: null, routeValid: true,
    } }]);
    const { csv } = exportFormalAttemptsCsv({ ...source, provider: "osrm-plus", timingKind: "injected" });
    const row = csv.split("\r\n")[1];
    expect(row.split(",").slice(19, 26)).toEqual(["injected", "0", "0", "0", "", "0", "true"]);
    expect(row).toContain("OSRMPlus (https://osrmplus.com)");
    expect(row).not.toContain("JustRouting API");
  });

  it.each([
    ["missing slots", { ...detail(), counts: { ...detail().counts, planned: 2 } }],
    ["count mismatch", { ...detail(), counts: { ...detail().counts, actual: 0 } }],
    ["duplicate ordinals", detail([succeeded, succeeded])],
    ["out-of-order slots", detail([{ ...succeeded, runOrdinal: 2 }, succeeded])],
    ["unrelated dataset", detail([{ ...succeeded, datasetId: "other" }])],
    ["duplicate dataset", detail([succeeded], [pilot, pilot])],
    ["duplicate frozen identity", detail([succeeded], [pilot, { ...evaluation, benchmarkCaseId: pilot.benchmarkCaseId }])],
    ["dataset without slots", detail([succeeded], [pilot, evaluation])],
    ["interleaved datasets", detail([
      succeeded,
      { ...succeeded, datasetId: evaluation.datasetId, runOrdinal: 2 },
      { ...succeeded, runOrdinal: 3 },
      { ...succeeded, datasetId: evaluation.datasetId, runOrdinal: 4 },
    ], [pilot, evaluation])],
    ["unequal planned slots", detail([
      succeeded,
      { ...succeeded, runOrdinal: 2 },
      { ...succeeded, datasetId: evaluation.datasetId, runOrdinal: 3 },
    ], [pilot, evaluation])],
    ["evaluation scheduled before pilot", detail([
      { ...succeeded, datasetId: evaluation.datasetId },
      { ...succeeded, runOrdinal: 2 },
    ], [pilot, evaluation])],
    ["warm-up after measured", detail([
      succeeded, { ...succeeded, runRole: "warm-up", runOrdinal: 2 },
    ])],
    ["warm-up without measured slots", detail([{ ...succeeded, runRole: "warm-up" }])],
    ["empty attempted result", detail([{ ...succeeded, result: null }])],
    ["unrecorded result", detail([{ ...unexecuted, result: succeeded.result }], [pilot], "partial")],
    ["mismatched batch status", detail([unexecuted])],
    ["inconsistent saved distance", detail([{ ...succeeded, result: {
      ...succeeded.result!, distanceSavedM: 0,
    } }])],
    ["missing nonzero-baseline percentage", detail([{ ...succeeded, result: {
      ...succeeded.result!, improvementPercentage: null,
    } }])],
    ["invalid baseline percentage", detail([{ ...succeeded, result: {
      baseline: { totalDistanceM: 0 }, hybrid: { totalDistanceM: 0 }, distanceSavedM: 0,
      improvementPercentage: 2, routeValid: true,
    } }])],
    ["path-like batch ID", { ...detail(), identity: { ...detail().identity, batchId: "../unsafe" } }],
    ["private extensions", { ...detail(), coordinates: [110, -7], environment: { machineConditions: "private" } }],
    ["non-finite timing", detail([{ ...succeeded, elapsedMs: Infinity }])],
    ["missing detail", null],
  ])("rejects %s before serializing", (_case, data) => {
    expect(() => exportFormalAttemptsCsv(data)).toThrow("INVALID_FORMAL_HISTORY_DETAIL");
  });
});

describe("CSV cell safety", () => {
  it.each([
    ["jalan, A", '"jalan, A"'],
    ['depot "utama"', '"depot ""utama"""'],
    ["jalan\r\nSemarang", '"jalan\r\nSemarang"'],
    ["© Jalur", "© Jalur"],
    ["=1+1", "'=1+1"],
    ["+1", "'+1"],
    ["-12", "'-12"],
    ["@A1", "'@A1"],
    [" \tcatatan", "' \tcatatan"],
    ["\rA", "\"'\rA\""],
    ["\nA", "\"'\nA\""],
    ["\u200b \u0007=CMD", "'\u200b \u0007=CMD"],
    ["\u00a0＝1", "'\u00a0＝1"],
    ['=HYPERLINK("x","y")', '"\'=HYPERLINK(""x"",""y"")"'],
    [-12, "-12"],
    [0, "0"],
    [false, "false"],
    [null, ""],
  ])("safely encodes %j", (value, expected) => {
    expect(encodeFormalCsvCell(value)).toBe(expected);
  });
});
