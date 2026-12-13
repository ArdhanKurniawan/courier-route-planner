import { beforeEach, describe, expect, it, vi } from "vitest";
import { FormalBenchmarkPlanError } from "@/application/optimization/formal-benchmark-plan";
import { prepareFormalBenchmark, type FormalBenchmarkRecord } from "@/application/optimization/formal-benchmark-runner";
import { buildBenchmarkInput } from "@/domain/benchmark-input";
import { buildDistanceMatrixSnapshot, matrixProviderEndpoints, type MatrixProviderId } from "@/domain/distance-matrix";
import { nearestNeighborTwoOpt } from "@/domain/nn-two-opt";
import { validateRouteResult } from "@/domain/route-validator";
import type { StoredDistanceMatrix } from "@/lib/validation/distance-matrix";
import { baseline, frozenOptimizationFixture, hybrid } from "../fixtures/frozen-optimization";

vi.mock("@/domain/nn-two-opt", { spy: true });
vi.mock("@/domain/route-validator", { spy: true });

function matrixParts(matrix: StoredDistanceMatrix) {
  const { id, benchmarkCaseId, requestId, matrixHash, zeroPairs, comparisonEligible, ...body } = matrix;
  return {
    body,
    stored: { id, benchmarkCaseId, requestId },
    derived: { matrixHash, zeroPairs, comparisonEligible },
  };
}

function input({ zero = false, flat = false } = {}) {
  const fixture = frozenOptimizationFixture();
  const { body, stored, derived } = matrixParts(fixture.matrix);
  const values = body.matrix.map((row, from) => row.map((value, to) => from === to || zero ? 0 : flat ? 1 : value));
  const matrix = zero || flat
    ? { ...buildDistanceMatrixSnapshot({ ...body, matrix: values }), ...stored }
    : { ...body, ...stored, ...derived };
  return {
    plan: {
      version: "formal-benchmark-plan/v1",
      batchId: "QA-offline",
      algorithm: "NN_2OPT",
      algorithmVersion: "nn-two-opt/v1",
      provider: { id: "just-routing", profile: "driving", options: { ...matrix.options } },
      warmups: 1,
      repetitions: 2,
      datasets: [{
        datasetId: "dataset-a",
        role: "evaluation",
        benchmarkCaseId: matrix.benchmarkCaseId,
        distanceMatrixId: matrix.id,
        inputHash: matrix.inputHash,
        matrixHash: matrix.matrixHash,
        nodeOrder: matrix.nodeOrder.map(({ index, kind, id }) => ({ index, kind, id })),
      }],
    },
    snapshots: [{ datasetId: "dataset-a", benchmarkCase: fixture.archived, distanceMatrix: matrix }],
  };
}

function addPilot(bundle: ReturnType<typeof input>, provider: MatrixProviderId = "just-routing") {
  const { benchmarkCase: original, distanceMatrix: matrix } = bundle.snapshots[0];
  const { body } = matrixParts(matrix);
  const [depot, ...orders] = original.nodes;
  const benchmarkCase = buildBenchmarkInput({
    scenario: { ...original.scenario, id: "3", customerCount: original.configuredCustomerCount },
    depot,
    orders: orders.map((order) => ({ ...order, scenarioId: "3" })),
    provenance: { ...original.provenance, benchmarkCaseId: "100" },
  });
  const snapshot = buildDistanceMatrixSnapshot({
    ...body,
    endpoint: matrixProviderEndpoints[provider],
    inputHash: benchmarkCase.inputHash,
    provenance: { ...body.provenance, actualProvider: provider },
  });
  bundle.snapshots.push({ datasetId: "pilot", benchmarkCase, distanceMatrix: { ...snapshot, id: "101", benchmarkCaseId: "100", requestId: matrix.requestId } });
  bundle.plan.datasets.push({ ...bundle.plan.datasets[0], datasetId: "pilot", role: "pilot", benchmarkCaseId: "100", distanceMatrixId: "101", inputHash: snapshot.inputHash, matrixHash: snapshot.matrixHash });
  // Exercise the serialized contract, with no fixture object prototypes or frozen references.
  return JSON.parse(JSON.stringify(bundle)) as typeof bundle;
}

function collect() {
  const records: FormalBenchmarkRecord[] = [];
  return { records, write: (record: FormalBenchmarkRecord) => { records.push(record); } };
}

beforeEach(() => vi.clearAllMocks());

describe("formal benchmark plan", () => {
  it("freezes validated inputs and schedules pilot before evaluation, warm-up before measurement", async () => {
    const bundle = addPilot(input());
    const prepared = prepareFormalBenchmark(bundle);
    expect(Object.isFrozen(prepared.plan.datasets[0].nodeOrder[0])).toBe(true);
    expect(Object.isFrozen(prepared.plan.provider.options)).toBe(true);
    expect(Object.isFrozen(prepared.schedule[0])).toBe(true);
    bundle.plan.datasets[0].nodeOrder.reverse();
    bundle.snapshots[0].distanceMatrix = { ...bundle.snapshots[0].distanceMatrix, matrix: [] };
    expect(prepared.schedule.map(({ datasetId, runRole }) => [datasetId, runRole])).toEqual([
      ["pilot", "warm-up"], ["pilot", "measured"], ["pilot", "measured"],
      ["dataset-a", "warm-up"], ["dataset-a", "measured"], ["dataset-a", "measured"],
    ]);
    const sink = collect();
    const summary = await prepared.run(sink);
    expect(summary).toMatchObject({ status: "complete", counts: { planned: 6, actual: 6, failed: 0, incomplete: 0 }, byRole: {
      pilot: { "warm-up": { actual: 1 }, measured: { actual: 2 } },
      evaluation: { "warm-up": { actual: 1 }, measured: { actual: 2 } },
    } });
    expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(6);
    expect(vi.mocked(nearestNeighborTwoOpt).mock.results.map(({ value }) => value).every((value, index, list) => list.indexOf(value) === index)).toBe(true);
  });

  it.each([
    ["mixed actual providers", () => addPilot(input(), "osrm-plus")],
    ["wrong profile", () => { const bundle = input(); bundle.plan.provider.profile = "car"; return bundle; }],
    ["wrong options", () => { const bundle = input(); bundle.plan.provider.options.snapRadiusM = 2; return bundle; }],
    ["legacy without provenance", () => { const bundle = input(); bundle.snapshots[0].distanceMatrix = frozenOptimizationFixture({ legacy: true }).matrix; return bundle; }],
    ["duplicate input", () => { const bundle = input(); bundle.plan.datasets.push({ ...bundle.plan.datasets[0], datasetId: "other", role: "pilot" }); return bundle; }],
    ["input hash mismatch", () => { const bundle = input(); bundle.plan.datasets[0].inputHash = "0".repeat(64); return bundle; }],
    ["matrix hash mismatch", () => { const bundle = input(); bundle.plan.datasets[0].matrixHash = "0".repeat(64); return bundle; }],
    ["wrong node order", () => { const bundle = input(); bundle.plan.datasets[0].nodeOrder.reverse(); return bundle; }],
    ["malformed matrix", () => { const bundle = input(); bundle.snapshots[0].distanceMatrix = { ...bundle.snapshots[0].distanceMatrix, matrix: [[0]] }; return bundle; }],
    ["invalid role", () => { const bundle = input(); bundle.plan.datasets[0].role = "production"; return bundle; }],
    ["invalid measured count", () => { const bundle = input(); bundle.plan.repetitions = 0; return bundle; }],
    ["invalid warm-up count", () => { const bundle = input(); bundle.plan.warmups = -1; return bundle; }],
    ["missing snapshot", () => { const bundle = input(); bundle.snapshots.pop(); return bundle; }],
  ] as const)("rejects %s before invoking the solver", (_label, make) => {
    const bundle = make();
    expect(() => prepareFormalBenchmark(bundle)).toThrow(FormalBenchmarkPlanError);
    expect(nearestNeighborTwoOpt).not.toHaveBeenCalled();
  });
});

function attemptRecords(records: FormalBenchmarkRecord[]) {
  return records.filter((record) => record.type === "attempt");
}

describe("formal benchmark execution", () => {
  it("times the full pipeline once per invocation and verifies both directed tours after the timer", async () => {
    const bundle = input();
    bundle.plan.warmups = 0;
    bundle.plan.repetitions = 1;
    const sink = collect();
    const now = vi.fn().mockReturnValueOnce(10).mockReturnValueOnce(12.5);
    await prepareFormalBenchmark(bundle).run({ ...sink, now });
    expect(now).toHaveBeenCalledTimes(2);
    expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(1);
    expect(validateRouteResult).toHaveBeenCalledTimes(2);
    const [start, end] = now.mock.invocationCallOrder;
    expect(start).toBeLessThan(vi.mocked(nearestNeighborTwoOpt).mock.invocationCallOrder[0]);
    expect(end).toBeGreaterThan(vi.mocked(nearestNeighborTwoOpt).mock.invocationCallOrder[0]);
    expect(end).toBeLessThan(vi.mocked(validateRouteResult).mock.invocationCallOrder[0]);
    expect(attemptRecords(sink.records)[0]).toMatchObject({ status: "succeeded", elapsedMs: 2.5, result: { baseline: { route: baseline, totalDistanceM: 27 }, hybrid: { route: hybrid, totalDistanceM: 24 }, distanceSavedM: 3, routeValid: true, customerCount: 3 } });
  });

  it.each([[true, false, null], [false, true, 0]] as const)("retains zero readings and preserves undefined zero-baseline improvement (%s, %s)", async (zero, flat, percentage) => {
    const sink = collect();
    await prepareFormalBenchmark(input({ zero, flat })).run({ ...sink, now: () => 1 });
    expect(attemptRecords(sink.records)).toHaveLength(3);
    for (const record of attemptRecords(sink.records)) {
      expect(record).toMatchObject({ status: "succeeded", elapsedMs: 0, result: { distanceSavedM: 0, improvementPercentage: percentage } });
    }
  });

  it("retains exception, invalid route and invalid timer attempts without retries or fake results", async () => {
    const bundle = input();
    const sink = collect();
    vi.mocked(nearestNeighborTwoOpt)
      .mockImplementationOnce(() => { throw new Error("internal detail"); })
      .mockReturnValueOnce({ route: [0, 1, 1, 2, 0], totalDistanceM: 1, algorithm: "NN_2OPT", diagnostics: { twoOptPasses: 1, acceptedImprovements: 0, nnInitialDistanceM: 27 } });
    const times = [3, 5, 6, 7, 8, Infinity];
    const summary = await prepareFormalBenchmark(bundle).run({ ...sink, now: () => times.shift()! });
    expect(summary.counts).toMatchObject({ actual: 3, failed: 3 });
    expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(3);
    expect(attemptRecords(sink.records)).toMatchObject([
      { status: "failed", reason: "SOLVER_FAILED", elapsedMs: 2, result: null },
      { status: "failed", reason: "INVALID_RESULT", elapsedMs: 1, result: null },
      { status: "failed", reason: "INVALID_TIMING", elapsedMs: null, result: null },
    ]);
    expect(JSON.stringify(sink.records)).not.toContain("internal detail");
  });

  it("records deterministic drift as an integrity failure, even if the second tour is valid", async () => {
    const sink = collect();
    const nn = { route: baseline, totalDistanceM: 27, algorithm: "NN_2OPT", diagnostics: { nnInitialDistanceM: 27, twoOptPasses: 1, acceptedImprovements: 0 } } as const;
    vi.mocked(nearestNeighborTwoOpt).mockReturnValueOnce(nn);
    const summary = await prepareFormalBenchmark(input()).run(sink);
    expect(summary.counts).toMatchObject({ actual: 3, failed: 2 });
    expect(attemptRecords(sink.records)[1]).toMatchObject({ status: "failed", reason: "DETERMINISM_MISMATCH", result: { hybrid: { route: hybrid } } });
  });

  it("retains a partial journal when interrupted and reports unattempted slots", async () => {
    const sink = collect();
    const controller = new AbortController();
    const summary = await prepareFormalBenchmark(input()).run({ signal: controller.signal, write(record) {
      sink.write(record);
      if (record.type === "attempt") controller.abort();
    } });
    expect(summary).toMatchObject({ status: "interrupted", counts: { planned: 3, actual: 1, failed: 0, incomplete: 2 } });
    expect(sink.records.map(({ type }) => type)).toEqual(["batch", "attempt-start", "attempt", "summary"]);
    expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(sink.records)).not.toContain("QA depot");
  });

  it("handles event-loop cancellation with a synchronous sink", async () => {
    const sink = collect();
    const controller = new AbortController();
    const summary = await prepareFormalBenchmark(input()).run({
      signal: controller.signal,
      write(record) {
        sink.write(record);
        if (record.type === "attempt" && record.runOrdinal === 1) {
          setImmediate(() => controller.abort());
        }
      },
    });
    expect(summary.counts).toMatchObject({ planned: 3, actual: 1, failed: 0, incomplete: 2 });
    expect(attemptRecords(sink.records)[1]).toMatchObject({ status: "incomplete", reason: "INTERRUPTED", elapsedMs: null });
    expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(1);
  });

  it("retains earlier records and stops executing when the sink fails", async () => {
    const sink = collect();
    const pending = prepareFormalBenchmark(input()).run({
      write(record) {
        if (record.type === "attempt-start" && record.runOrdinal === 2) {
          throw new Error("disk write failure");
        }
        sink.write(record);
      },
    });
    await expect(pending).rejects.toThrow("disk write failure");
    expect(sink.records.map(({ type }) => type)).toEqual(["batch", "attempt-start", "attempt"]);
    expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(1);
  });
});
