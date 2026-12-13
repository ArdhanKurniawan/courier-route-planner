// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createOptimizationResultService } from "@/application/optimization/optimization-result-service";
import {
  createRunOptimizationService,
  RunOptimizationError,
} from "@/application/optimization/run-optimization-service";
import { buildBenchmarkInput } from "@/domain/benchmark-input";
import { buildDistanceMatrixSnapshot } from "@/domain/distance-matrix";
import {
  OptimizationResultError,
  type ExperimentResultRepository,
  type StoredExperiment,
  type StoredExperimentAttempt,
} from "@/lib/validation/optimization-result";

const benchmarkCaseId = "9007199254740993";
const distanceMatrixId = "9007199254740994";
const experimentId = "9007199254740995";
const createRequestId = "2df2b8b9-9783-4e4c-ae69-e2eede51c064";
const runRequestId = "594d5025-25c0-451a-8b4f-68e1847967a0";
const nextRequestId = "841beba3-184f-4435-8c59-9b7372e691c4";
const timestamp = "2026-11-29T06:00:00.000Z";
const directional = [
  [0, 6, 6, 15],
  [1, 0, 4, 12],
  [11, 4, 0, 13],
  [4, 7, 4, 0],
];

// A synthetic experiment fixture. No provider or database connection is used.
function fixture(matrix = directional) {
  const frozen = buildBenchmarkInput({
    scenario: {
      id: "1",
      depotId: "2",
      name: "Synthetic",
      distributionPattern: "random",
      customerCount: 10,
      radiusMinM: null,
      radiusMaxM: null,
      generationSeed: null,
      status: "draft",
    },
    depot: {
      id: "2",
      name: "Synthetic depot",
      address: null,
      latitude: -7,
      longitude: 110,
      isActive: true,
    },
    orders: Array.from({ length: matrix.length - 1 }, (_, i) => ({
      id: String(100 + i),
      scenarioId: "1",
      orderCode: "TEST-" + i,
      customerName: "Synthetic customer",
      address: null,
      latitude: -7 + i / 100,
      longitude: 110,
      source: "manual",
    })),
    provenance: { benchmarkCaseId, frozenAt: timestamp },
  });
  const nodeOrder = frozen.nodes.map(
    ({ index, kind, id, latitude, longitude }) => ({
      index,
      kind,
      id,
      latitude,
      longitude,
    }),
  );
  const stored = {
    ...buildDistanceMatrixSnapshot({
      version: "distance-matrix/v1",
      provider: "osrm",
      endpoint: "https://api.justrouting.tech/",
      profile: "driving",
      options: {
        annotations: "distance",
        generateHints: false,
        snapRadiusM: 20,
      },
      unit: "meter",
      directed: true,
      inputHash: frozen.inputHash,
      nodeOrder,
      matrix,
      snapping: nodeOrder.map(({ latitude, longitude }) => ({
        source: { latitude, longitude, distanceM: 0 },
        destination: { latitude, longitude, distanceM: 0 },
      })),
      provenance: {
        generatedAt: timestamp,
        apiVersion: "v1",
        actualProvider: "just-routing",
        dataVersion: null,
        softwareVersion: null,
        networkExtract: null,
        codeRevision: null,
      },
    }),
    id: distanceMatrixId,
    benchmarkCaseId,
    requestId: createRequestId,
  };
  const cases = {
    findById: vi.fn(async (): Promise<typeof frozen | null> => frozen),
  };
  const matrices = {
    findById: vi.fn(async (): Promise<typeof stored | null> => stored),
  };
  const optimization = createRunOptimizationService(cases, matrices, () => 15);
  const runOptimization = vi.fn(optimization.run);
  let experiment: StoredExperiment | null = null;
  const attempts: StoredExperimentAttempt[] = [];
  const repository = {
    findExperiment: vi.fn<ExperimentResultRepository["findExperiment"]>(
      async () => experiment,
    ),
    findExperimentByRequestId: vi.fn<
      ExperimentResultRepository["findExperimentByRequestId"]
    >(async (id) => (experiment?.requestId === id ? experiment : null)),
    appendExperiment: vi.fn<ExperimentResultRepository["appendExperiment"]>(
      async (definition) => {
        experiment = { ...definition, id: experimentId };
        return experiment;
      },
    ),
    findAttemptByRequestId: vi.fn<
      ExperimentResultRepository["findAttemptByRequestId"]
    >(
      async (id, requestId) =>
        attempts.find(
          (row) => row.experimentId === id && row.requestId === requestId,
        ) ?? null,
    ),
    findAttemptBySlot: vi.fn<ExperimentResultRepository["findAttemptBySlot"]>(
      async (id, run, attempt) =>
        attempts.find(
          (row) =>
            row.experimentId === id &&
            row.runNumber === run &&
            row.attemptNumber === attempt,
        ) ?? null,
    ),
    appendAttempt: vi.fn<ExperimentResultRepository["appendAttempt"]>(
      async (_experiment, attempt) => {
        const result = {
          ...attempt,
          id: String(BigInt(experimentId) + BigInt(attempts.length + 1)),
        };
        attempts.push(result);
        return result;
      },
    ),
  } satisfies ExperimentResultRepository;
  const input = {
    benchmarkCaseId,
    distanceMatrixId,
    expectedInputHash: stored.inputHash,
    expectedMatrixHash: stored.matrixHash,
  };
  const createInput = { ...input, requestId: createRequestId };
  const runInput = {
    experimentId,
    requestId: runRequestId,
    runNumber: 1,
    attemptNumber: 1,
  };
  const service = createOptimizationResultService({
    cases,
    matrices,
    repository,
    runOptimization,
    clock: () => new Date(timestamp),
  });
  return {
    service,
    cases,
    matrices,
    stored,
    frozen,
    repository,
    runOptimization,
    createInput,
    runInput,
    input,
    attempts,
  };
}

describe("optimization result application service", () => {
  it("persists both same-matrix routes with directed return edges and no outbound OSRM", async () => {
    const f = fixture();
    const before = structuredClone([f.frozen, f.stored]);
    const fetcher = vi.fn(() => {
      throw new Error("unexpected network");
    });
    vi.stubGlobal("fetch", fetcher);
    try {
      const savedExperiment = await f.service.createExperiment(f.createInput);
      const saved = await f.service.executeAttempt(f.runInput);
      expect(savedExperiment).toMatchObject({
        id: experimentId,
        benchmarkCaseId,
        distanceMatrixId,
        algorithm: "NN_2OPT",
        algorithmVersion: "nn-two-opt/v1",
        inputHash: f.stored.inputHash,
        matrixHash: f.stored.matrixHash,
      });
      expect(saved).toMatchObject({
        status: "succeeded",
        timingKind: "operational-demo",
        failureCode: null,
        metrics: {
          baselineDistanceM: 27,
          hybridDistanceM: 24,
          distanceSavedM: 3,
          improvementPercentage: (3 / 27) * 100,
          customerCount: 3,
          visitedCustomerCount: 3,
          routeValid: true,
          twoOptPasses: 2,
          acceptedImprovements: 1,
        },
      });
      for (const [kind, indices, legs] of [
        ["baseline", [0, 1, 2, 3, 0], [null, 6, 4, 13, 4]],
        ["hybrid", [0, 3, 2, 1, 0], [null, 15, 4, 4, 1]],
      ] as const) {
        const points = saved.routePoints.filter(
          (point) => point.routeKind === kind,
        );
        expect(points.map((point) => point.sequenceNumber)).toEqual([
          0, 1, 2, 3, 4,
        ]);
        expect(points.map((point) => point.nodeIndex)).toEqual(indices);
        expect(points.map((point) => point.distanceFromPreviousM)).toEqual(
          legs,
        );
      }
      expect(f.runOptimization).toHaveBeenCalledExactlyOnceWith(f.input);
      expect(f.repository.appendAttempt).toHaveBeenCalledTimes(1);
      expect(fetcher).not.toHaveBeenCalled();
      expect([f.frozen, f.stored]).toEqual(before);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    [
      [
        [0, 0],
        [0, 0],
      ],
      null,
    ],
    [
      [
        [0, 2],
        [3, 0],
      ],
      0,
    ],
  ] as const)(
    "persists no improvement with the correct denominator semantics (%j)",
    async (matrix, percentage) => {
      const f = fixture(matrix.map((row) => [...row]));
      await f.service.createExperiment(f.createInput);
      expect(await f.service.executeAttempt(f.runInput)).toMatchObject({
        status: "succeeded",
        metrics: { distanceSavedM: 0, improvementPercentage: percentage },
      });
    },
  );

  it("distinguishes idempotent replays, occupied slots and intentional new runs", async () => {
    const f = fixture();
    const experiment = await f.service.createExperiment(f.createInput);
    expect(await f.service.createExperiment(f.createInput)).toEqual(experiment);
    expect(f.repository.appendExperiment).toHaveBeenCalledTimes(1);
    await expect(
      f.service.createExperiment({
        ...f.createInput,
        expectedMatrixHash: "a".repeat(64),
      }),
    ).rejects.toMatchObject({ code: "REQUEST_CONFLICT" });
    const first = await f.service.executeAttempt(f.runInput);
    expect(await f.service.executeAttempt(f.runInput)).toEqual(first);
    await expect(
      f.service.executeAttempt({ ...f.runInput, runNumber: 2 }),
    ).rejects.toMatchObject({ code: "REQUEST_CONFLICT" });
    await expect(
      f.service.executeAttempt({ ...f.runInput, requestId: nextRequestId }),
    ).rejects.toMatchObject({ code: "ATTEMPT_CONFLICT" });
    await expect(
      f.service.executeAttempt({
        ...f.runInput,
        requestId: nextRequestId,
        attemptNumber: 2,
      }),
    ).rejects.toMatchObject({ code: "ATTEMPT_CONFLICT" });
    const next = await f.service.executeAttempt({
      ...f.runInput,
      requestId: nextRequestId,
      runNumber: 2,
    });
    expect(next.id).not.toBe(first.id);
    expect(f.runOptimization).toHaveBeenCalledTimes(2);
  });

  it("persists a verified solver failure without metrics or routes and accepts an explicit retry", async () => {
    const f = fixture();
    await f.service.createExperiment(f.createInput);
    f.runOptimization.mockRejectedValueOnce(
      new RunOptimizationError(
        "BENCHMARK_RUN_FAILED",
        {
          benchmarkCaseId,
          distanceMatrixId,
          inputHash: f.stored.inputHash,
          matrixHash: f.stored.matrixHash,
        },
        { cause: new Error("private stack detail") },
      ),
    );
    const failed = await f.service.executeAttempt(f.runInput);
    expect(failed).toMatchObject({
      status: "failed",
      metrics: null,
      routePoints: [],
      failureCode: "BENCHMARK_RUN_FAILED",
    });
    expect(JSON.stringify(failed)).not.toContain("private stack detail");
    const retry = await f.service.executeAttempt({
      ...f.runInput,
      requestId: nextRequestId,
      attemptNumber: 2,
    });
    expect(retry.status).toBe("succeeded");
    expect(f.attempts[0]).toEqual(failed);
    expect(f.attempts.map((item) => item.attemptNumber)).toEqual([1, 2]);
  });

  it("replays the same UUID if its first attempt commits between request and slot reads", async () => {
    const f = fixture();
    await f.service.createExperiment(f.createInput);
    const committed = await f.service.executeAttempt(f.runInput);
    f.repository.findAttemptByRequestId.mockResolvedValueOnce(null);
    expect(await f.service.executeAttempt(f.runInput)).toEqual(committed);
    expect(f.runOptimization).toHaveBeenCalledTimes(1);
    expect(f.repository.appendAttempt).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid requests and experiment input drift before creating history", async () => {
    const f = fixture();
    await expect(
      f.service.createExperiment({ ...f.createInput, benchmarkCaseId: 1 }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(f.service.executeAttempt(f.runInput)).rejects.toMatchObject({
      code: "EXPERIMENT_NOT_FOUND",
    });
    await expect(
      f.service.createExperiment({
        ...f.createInput,
        expectedInputHash: "f".repeat(64),
      }),
    ).rejects.toMatchObject({ code: "BENCHMARK_INPUT_MISMATCH" });
    f.matrices.findById.mockResolvedValueOnce({
      ...f.stored,
      benchmarkCaseId: "200",
    });
    await expect(
      f.service.createExperiment(f.createInput),
    ).rejects.toMatchObject({ code: "BENCHMARK_INPUT_MISMATCH" });
    expect(f.repository.appendExperiment).not.toHaveBeenCalled();
    await f.service.createExperiment(f.createInput);
    f.matrices.findById.mockResolvedValueOnce({
      ...f.stored,
      matrixHash: "f".repeat(64),
    });
    await expect(f.service.executeAttempt(f.runInput)).rejects.toMatchObject({
      code: "BENCHMARK_INPUT_MISMATCH",
    });
    f.matrices.findById.mockResolvedValueOnce({
      ...f.stored,
      // Preserve the claimed hash but change the content read from the mock.
      matrix: [[0, 9, 6, 15], ...directional.slice(1)],
    });
    await expect(f.service.executeAttempt(f.runInput)).rejects.toMatchObject({
      code: "BENCHMARK_INPUT_MISMATCH",
    });
    expect(f.repository.appendAttempt).not.toHaveBeenCalled();
    expect(f.runOptimization).not.toHaveBeenCalled();
  });

  it("does not persist an unverifiable solver failure or retry automatically", async () => {
    const f = fixture();
    await f.service.createExperiment(f.createInput);
    f.runOptimization.mockRejectedValueOnce(
      new RunOptimizationError("BENCHMARK_RUN_FAILED"),
    );
    await expect(f.service.executeAttempt(f.runInput)).rejects.toMatchObject({
      code: "RESULT_INVALID",
    });
    expect(f.runOptimization).toHaveBeenCalledTimes(1);
    expect(f.repository.appendAttempt).not.toHaveBeenCalled();
  });

  it.each([
    "infinite timing",
    "mismatched total",
    "wrong algorithm",
    "wrong version",
    "wrong point mapping",
    "non-operational timing",
    "improvement without accepted moves",
    "missing final 2-Opt pass",
  ])("rejects %s from a malformed solver result", async (corruption) => {
    const f = fixture();
    await f.service.createExperiment(f.createInput);
    const result = await createRunOptimizationService(
      f.cases,
      f.matrices,
      () => 5,
    ).run(f.input);
    const raw = structuredClone(result) as unknown as {
      algorithm: string;
      algorithmVersion: string;
      hybrid: {
        executionTimeMs: number;
        totalDistanceM: number;
        timingKind: string;
        acceptedImprovements: number;
        twoOptPasses: number;
      };
      evaluation: { nodeOrder: { id: string }[] };
    };
    if (corruption === "infinite timing") raw.hybrid.executionTimeMs = Infinity;
    if (corruption === "mismatched total") raw.hybrid.totalDistanceM = 25;
    if (corruption === "wrong algorithm") raw.algorithm = "unsupported";
    if (corruption === "wrong version") raw.algorithmVersion = "future";
    if (corruption === "wrong point mapping")
      raw.evaluation.nodeOrder[1].id = "9999";
    if (corruption === "non-operational timing")
      raw.hybrid.timingKind = "formal";
    if (corruption === "improvement without accepted moves")
      raw.hybrid.acceptedImprovements = 0;
    if (corruption === "missing final 2-Opt pass")
      raw.hybrid.twoOptPasses = raw.hybrid.acceptedImprovements;
    f.runOptimization.mockResolvedValueOnce(raw as unknown as typeof result);
    await expect(f.service.executeAttempt(f.runInput)).rejects.toMatchObject({
      code: "RESULT_INVALID",
    });
    expect(f.repository.appendAttempt).not.toHaveBeenCalled();
  });

  it("exposes ambiguous storage outcomes without retry and keeps reconciliation read-only", async () => {
    const f = fixture();
    await f.service.createExperiment(f.createInput);
    f.repository.appendAttempt.mockRejectedValueOnce(
      new OptimizationResultError("COMMIT_UNKNOWN", runRequestId),
    );
    await expect(f.service.executeAttempt(f.runInput)).rejects.toMatchObject({
      code: "COMMIT_UNKNOWN",
      requestId: runRequestId,
    });
    expect(
      await f.service.recoverAttempt(experimentId, runRequestId),
    ).toBeNull();
    expect(f.repository.appendAttempt).toHaveBeenCalledTimes(1);
    expect(f.runOptimization).toHaveBeenCalledTimes(1);
  });
});
