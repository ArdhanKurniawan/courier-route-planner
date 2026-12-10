import { describe, expect, it } from "vitest";
import { summarizeFormalResults } from "@/application/optimization/formal-results-summary";
import { formatFormalDistance, formatFormalMetric } from "@/lib/format-formal-metric";
import { formalHistoryDetailResponse, type FormalHistoryDetail } from "@/lib/validation/formal-history";

type Attempt = FormalHistoryDetail["attempts"][number];
type Dataset = FormalHistoryDetail["datasets"][number];

const pilot: Dataset = {
  datasetId: "pilot-sample",
  role: "pilot",
  actualOrderCount: 10,
  benchmarkCaseId: "9007199254740993",
  distanceMatrixId: "9007199254740994",
  inputHash: "a".repeat(64),
  matrixHash: "b".repeat(64),
  matrixGeneratedAt: "2026-11-29T07:18:12.310Z",
};

const measured: Attempt = {
  datasetId: pilot.datasetId,
  runOrdinal: 1,
  runRole: "measured",
  status: "succeeded",
  reason: null,
  elapsedMs: 0.0000125,
  result: {
    baseline: { totalDistanceM: 1000 },
    hybrid: { totalDistanceM: 900 },
    distanceSavedM: 100,
    improvementPercentage: 10,
    routeValid: true,
  },
};

function detail(attempts: Attempt[], datasets = [pilot]) {
  const succeeded = attempts.filter((attempt) => attempt.status === "succeeded").length;
  const failed = attempts.filter((attempt) => attempt.status === "failed").length;
  const actual = succeeded + failed;
  const incomplete = attempts.length - actual;
  const status = attempts.some((attempt) => attempt.status === "incomplete")
    ? "interrupted" : incomplete ? "partial" : "complete";
  return formalHistoryDetailResponse.parse({
    data: {
      identity: { batchId: "synthetic", environmentRef: "9f027575-664b-42d0-a16a-a2725297dfeb" },
      status,
      evidence: "snapshot-and-routes-verified",
      counts: { planned: attempts.length, actual, succeeded, failed, incomplete },
      startedAt: "2026-11-29T07:25:12.310Z",
      completedAt: status === "partial" ? null : "2026-11-29T07:25:12.311Z",
      provider: "just-routing",
      profile: "driving",
      algorithmVersion: "nn-two-opt/v1",
      timingKind: "performance.now",
      datasets,
      attempts,
    },
  }).data;
}

describe("formal results per dataset", () => {
  it("keeps frozen identities and records the original metrics for one measured pilot success", () => {
    const result = summarizeFormalResults(detail([measured]))[0];
    expect(result.dataset).toEqual(pilot);
    expect(result.evidence).toBe("snapshot-and-routes-verified");
    expect(result.verifiedMeasuredRoutes).toBe(1);
    expect(result.measured).toMatchObject({ planned: 1, actual: 1, succeeded: 1, failed: 0 });
    expect(result.metrics).toEqual({
      baselineDistanceM: { mean: 1000, sampleCount: 1 },
      hybridDistanceM: { mean: 900, sampleCount: 1 },
      distanceSavedM: { mean: 100, sampleCount: 1 },
      improvementPercentage: { mean: 10, sampleCount: 1 },
      elapsedMs: { mean: 0.0000125, sampleCount: 1 },
    });
  });

  it("averages all successful measured timings and counts a recorded zero", () => {
    const warmup: Attempt = { ...measured, runRole: "warm-up", elapsedMs: 90 };
    const result = summarizeFormalResults(detail([
      warmup,
      { ...measured, runOrdinal: 2, elapsedMs: 0 },
      { ...measured, runOrdinal: 3, elapsedMs: 0.125 },
      { ...measured, runOrdinal: 4, elapsedMs: 0.25 },
    ]))[0];
    expect(result.warmup).toMatchObject({ planned: 1, actual: 1, succeeded: 1 });
    expect(result.measured).toMatchObject({ planned: 3, actual: 3, succeeded: 3 });
    expect(result.metrics.elapsedMs).toEqual({ mean: 0.125, sampleCount: 3 });
    expect(result.metrics.improvementPercentage).toEqual({ mean: 10, sampleCount: 3 });
  });

  it.each([
    { status: "incomplete", reason: "INTERRUPTED", interrupted: 1, unknown: 0 },
    { status: "unknown", reason: null, interrupted: 0, unknown: 1 },
  ] as const)("keeps $status and failed outcomes out of successful measurements", ({
    status, reason, interrupted, unknown,
  }) => {
    const unresolved: Attempt = {
      ...measured, runOrdinal: 3, status, reason, result: null, elapsedMs: null,
    };
    const data = detail([
      measured,
      { ...measured, runOrdinal: 2, status: "failed", reason: "DETERMINISM_MISMATCH", elapsedMs: 80 },
      unresolved,
      { ...unresolved, runOrdinal: 4, status: "unexecuted", reason: null },
    ]);
    const result = summarizeFormalResults(data)[0];
    expect(result.measured).toEqual({
      planned: 4, actual: 2, succeeded: 1, failed: 1, incomplete: 2,
      interrupted, unknown, unexecuted: 1,
    });
    expect(result.verifiedMeasuredRoutes).toBe(1);
    expect(result.metrics.elapsedMs).toEqual({ mean: 0.0000125, sampleCount: 1 });
    expect(data.attempts[1].result).toEqual(measured.result);
    expect(data.attempts[1].elapsedMs).toBe(80);
  });

  it("keeps dataset order and roles with unavailable metrics on an unexecuted dataset", () => {
    const evaluation: Dataset = {
      ...pilot, datasetId: "eval-sample", role: "evaluation", actualOrderCount: 25,
      benchmarkCaseId: "9007199254740995", distanceMatrixId: "9007199254740996",
      inputHash: "c".repeat(64), matrixHash: "d".repeat(64),
    };
    const [empty, populated] = summarizeFormalResults(detail([
      measured,
      { ...measured, datasetId: evaluation.datasetId, runOrdinal: 2, status: "unexecuted",
        result: null, elapsedMs: null },
    ], [evaluation, pilot]));
    expect(empty.dataset).toEqual(evaluation);
    expect(populated.dataset).toEqual(pilot);
    expect(empty.measured).toMatchObject({ planned: 1, actual: 0, succeeded: 0, unexecuted: 1 });
    expect(Object.values(empty.metrics)).toEqual(
      Array.from({ length: 5 }, () => ({ mean: null, sampleCount: 0 })),
    );
  });

  it("counts recorded zero distances and leaves zero-baseline improvement unavailable", () => {
    const result = summarizeFormalResults(detail([{
      ...measured,
      elapsedMs: 0,
      result: {
        baseline: { totalDistanceM: 0 }, hybrid: { totalDistanceM: 0 },
        distanceSavedM: 0, improvementPercentage: null, routeValid: true,
      },
    }]))[0];
    expect(result.metrics.baselineDistanceM).toEqual({ mean: 0, sampleCount: 1 });
    expect(result.metrics.elapsedMs).toEqual({ mean: 0, sampleCount: 1 });
    expect(result.metrics.improvementPercentage).toEqual({ mean: null, sampleCount: 0 });
  });

  it("averages recorded percentages with their own denominator", () => {
    const result = summarizeFormalResults(detail([
      { ...measured, result: {
        baseline: { totalDistanceM: 100 }, hybrid: { totalDistanceM: 70 },
        distanceSavedM: 30, improvementPercentage: 30, routeValid: true,
      } },
      { ...measured, runOrdinal: 2, result: {
        baseline: { totalDistanceM: 200 }, hybrid: { totalDistanceM: 180 },
        distanceSavedM: 20, improvementPercentage: 10, routeValid: true,
      } },
      { ...measured, runOrdinal: 3, result: {
        baseline: { totalDistanceM: 0 }, hybrid: { totalDistanceM: 0 },
        distanceSavedM: 0, improvementPercentage: null, routeValid: true,
      } },
    ]))[0];
    expect(result.metrics.baselineDistanceM).toEqual({ mean: 100, sampleCount: 3 });
    expect(result.metrics.improvementPercentage).toEqual({ mean: 20, sampleCount: 2 });
  });

  it("keeps raw floating point precision and can summarize frozen input objects", () => {
    const rawDistance = 10749.300000000001;
    const data = detail([{ ...measured, result: {
      baseline: { totalDistanceM: rawDistance }, hybrid: { totalDistanceM: rawDistance },
      distanceSavedM: 0, improvementPercentage: 0, routeValid: true,
    } }]);
    const original = JSON.stringify(data);
    for (const attempt of data.attempts) {
      Object.freeze(attempt.result?.baseline);
      Object.freeze(attempt.result?.hybrid);
      Object.freeze(attempt.result);
      Object.freeze(attempt);
    }
    data.datasets.forEach(Object.freeze);
    Object.freeze(data.datasets);
    Object.freeze(data.attempts);
    const [result] = summarizeFormalResults(Object.freeze(data));
    expect(result.metrics.baselineDistanceM.mean).toBe(rawDistance);
    expect(result.metrics.improvementPercentage).toEqual({ mean: 0, sampleCount: 1 });
    expect(JSON.stringify(data)).toBe(original);
  });
});

describe("formal metric presentation", () => {
  it.each([
    [10749.300000000001, "m", "10.749,3"],
    [null, "m", "—"],
    [undefined, "%", "—"],
    [0, "ms", "0"],
    [0.0000125, "ms", "< 0,001"],
    [0.0001, "m", "< 0,01"],
    [13.29481919752916, "%", "13,29"],
    [-13.29481919752916, "%", "-13,29"],
    [-0.0001, "%", "> -0,01"],
  ] as const)("formats %s %s without turning a signed measurement into zero", (value, unit, expected) => {
    expect(formatFormalMetric(value, unit)).toBe(expected);
  });

  it.each([
    [10749.300000000001, "10,749 km"],
    [1000, "1 km"],
    [999.75, "999,75 m"],
    [0.0001, "< 0,01 m"],
    [0, "0 m"],
    [null, "—"],
  ] as const)("presents %s stored meters with a localized unit", (value, expected) => {
    expect(formatFormalDistance(value)).toBe(expected);
  });
});
