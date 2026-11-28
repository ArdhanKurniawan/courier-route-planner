// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BenchmarkCaseError } from "@/application/benchmark-cases/benchmark-case-service";
import { DistanceMatrixError } from "@/application/distance-matrices/distance-matrix-service";
import { createRunOptimizationService } from "@/application/optimization/run-optimization-service";
import { buildBenchmarkInput } from "@/domain/benchmark-input";
import { buildDistanceMatrixSnapshot } from "@/domain/distance-matrix";
import { nearestNeighbor, nearestNeighborTwoOpt } from "@/domain/nn-two-opt";
import {
  validateRouteResult,
  type DistanceMatrix,
  type Tour,
} from "@/domain/route-validator";
import type { StoredDistanceMatrix } from "@/lib/validation/distance-matrix";

vi.mock(import("@/domain/nn-two-opt"), async (original) => {
  const solver = await original();
  return {
    ...solver,
    nearestNeighbor: vi.fn(solver.nearestNeighbor),
    nearestNeighborTwoOpt: vi.fn(solver.nearestNeighborTwoOpt),
  };
});

vi.mock(import("@/domain/route-validator"), async (original) => {
  const validator = await original();
  return {
    ...validator,
    validateRouteResult: vi.fn(validator.validateRouteResult),
  };
});

const benchmarkCaseId = "9223372036854775701";
const distanceMatrixId = "9223372036854775702";
const frozenAt = "2026-11-28T12:00:00.000Z";

// All costs, points, and metadata in this file are synthetic test fixtures.
const directed: DistanceMatrix = [
  [0, 6, 6, 15],
  [1, 0, 4, 12],
  [11, 4, 0, 13],
  [4, 7, 4, 0],
];
const symmetric: DistanceMatrix = [
  [0, 1, 9, 1],
  [1, 0, 1, 9],
  [9, 1, 0, 1],
  [1, 9, 1, 0],
];

function fixture(matrix = directed) {
  const benchmark = buildBenchmarkInput({
    scenario: {
      id: "1",
      depotId: "2",
      name: "Synthetic case",
      distributionPattern: "random",
      customerCount: matrix.length + 5,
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
    orders: Array.from({ length: matrix.length - 1 }, (_, index) => ({
      id: String(BigInt("9007199254740993") + BigInt(index)),
      scenarioId: "1",
      orderCode: "SYNTHETIC-" + index,
      customerName: "Synthetic order",
      address: null,
      latitude: -7 + (index + 1) / 1000,
      longitude: 110,
      source: "manual",
    })),
    provenance: { benchmarkCaseId, frozenAt },
  });
  const nodeOrder = benchmark.nodes.map(
    ({ index, kind, id, latitude, longitude }) => ({
      index,
      kind,
      id,
      latitude,
      longitude,
    }),
  );
  const content = {
    version: "distance-matrix/v1",
    provider: "osrm",
    endpoint: "https://api.justrouting.tech/",
    profile: "driving",
    options: { annotations: "distance", generateHints: false, snapRadiusM: 20 },
    unit: "meter",
    directed: true,
    inputHash: benchmark.inputHash,
    nodeOrder,
    matrix,
    snapping: nodeOrder.map(({ latitude, longitude }) => ({
      source: { latitude, longitude, distanceM: 0 },
      destination: { latitude, longitude, distanceM: 0 },
    })),
    provenance: {
      generatedAt: frozenAt,
      apiVersion: "v1",
      actualProvider: "just-routing",
      generationMode: "research",
      dataVersion: null,
      softwareVersion: null,
      networkExtract: null,
      codeRevision: null,
    },
  };
  const stored = {
    ...buildDistanceMatrixSnapshot(content),
    id: distanceMatrixId,
    benchmarkCaseId,
    requestId: "4b3f59ed-f621-4d34-942a-686a42d4190f",
  };
  const input = {
    benchmarkCaseId,
    distanceMatrixId,
    expectedInputHash: stored.inputHash,
    expectedMatrixHash: stored.matrixHash,
  };
  const cases = {
    findById: vi
      .fn<() => Promise<typeof benchmark | null>>()
      .mockResolvedValue(benchmark),
  };
  const matrices = {
    findById: vi
      .fn<() => Promise<StoredDistanceMatrix | null>>()
      .mockResolvedValue(stored),
  };
  const clock = vi.fn(() => 100.25);
  const service = createRunOptimizationService(cases, matrices, clock);
  return { service, input, cases, matrices, benchmark, stored, content, clock };
}

function expectTour(matrix: DistanceMatrix, { route, totalDistanceM }: Tour) {
  expect(route).toHaveLength(matrix.length + 1);
  expect(route[0]).toBe(0);
  expect(route.at(-1)).toBe(0);
  expect(route.slice(1, -1).toSorted((a, b) => a - b)).toEqual(
    Array.from({ length: matrix.length - 1 }, (_, index) => index + 1),
  );
  const costs = route.slice(1).map((to, index) => matrix[route[index]][to]);
  expect(totalDistanceM).toBe(costs.reduce((total, value) => total + value, 0));
}

beforeEach(() => vi.resetAllMocks());

describe("Run Optimization from a frozen case and persisted matrix", () => {
  it("reports the independently checked directed 4-point oracle and exact meter savings", async () => {
    const { service, input, cases, matrices, stored, clock } = fixture();
    clock.mockReturnValueOnce(100.25).mockReturnValueOnce(101.75);
    const result = await service.run(input);
    expect(cases.findById).toHaveBeenCalledExactlyOnceWith(benchmarkCaseId);
    expect(matrices.findById).toHaveBeenCalledExactlyOnceWith(
      benchmarkCaseId,
      distanceMatrixId,
    );
    expect(result).toMatchObject({
      benchmarkCaseId,
      distanceMatrixId,
      inputHash: input.expectedInputHash,
      matrixHash: input.expectedMatrixHash,
      actualProvider: "just-routing",
      algorithm: "NN_2OPT",
      algorithmVersion: "nn-two-opt/v1",
      matrixProvenance: {
        version: "distance-matrix/v1",
        provider: "osrm",
        endpoint: stored.endpoint,
        profile: "driving",
        provenance: stored.provenance,
      },
      baseline: { route: [0, 1, 2, 3, 0], totalDistanceM: 27 },
      hybrid: {
        route: [0, 3, 2, 1, 0],
        totalDistanceM: 24,
        executionTimeMs: 1.5,
        timingKind: "operational-demo",
        twoOptPasses: 2,
        acceptedImprovements: 1,
      },
      evaluation: {
        distanceSavedM: 3,
        improvementPercentage: (3 / 27) * 100,
        customerCount: 3,
        visitedCustomerCount: 3,
        routeValid: true,
        nodeOrder: stored.nodeOrder,
        zeroPairs: [],
      },
    });
    expect(result.evaluation.nodeOrder[1].id).toBe("9007199254740993");
    expectTour(directed, result.baseline);
    expectTour(directed, result.hybrid);
  });

  it("accepts a symmetric snapshot with no improvement", async () => {
    const { service, input } = fixture(symmetric);
    const result = await service.run(input);
    expect(result.baseline.totalDistanceM).toBe(4);
    expect(result.hybrid.route).toEqual(result.baseline.route);
    expect(result.hybrid.acceptedImprovements).toBe(0);
    expect(result.evaluation.distanceSavedM).toBe(0);
    expect(result.evaluation.improvementPercentage).toBe(0);
    expectTour(symmetric, result.hybrid);
  });

  it.each([11, 26, 51])(
    "returns deterministic closed tours for %i synthetic points",
    async (count) => {
      const matrix = Array.from({ length: count }, (_, from) =>
        Array.from({ length: count }, (_, to) =>
          from === to ? 0 : to === (from + 1) % count ? 1 : 10,
        ),
      );
      const { service, input } = fixture(matrix);
      const first = await service.run(input);
      const second = await service.run(input);
      expect(second.baseline).toEqual(first.baseline);
      expect(second.hybrid.route).toEqual(first.hybrid.route);
      expect(second.hybrid.totalDistanceM).toBe(first.hybrid.totalDistanceM);
      expect(first.evaluation.customerCount).toBe(count - 1);
      expect(first.hybrid.totalDistanceM).toBe(count);
      expectTour(matrix, first.baseline);
      expectTour(matrix, first.hybrid);
    },
  );

  it("reports zero pairs and returns null percentage for a zero baseline", async () => {
    const { service, input } = fixture([
      [0, 0],
      [0, 0],
    ]);
    const result = await service.run(input);
    expectTour(
      [
        [0, 0],
        [0, 0],
      ],
      result.hybrid,
    );
    expect(result.evaluation).toMatchObject({
      distanceSavedM: 0,
      improvementPercentage: null,
      zeroPairs: [
        { from: 0, to: 1 },
        { from: 1, to: 0 },
      ],
    });
  });

  it("accepts a legacy matrix with actual provider unavailable", async () => {
    const { service, matrices, stored, content, input } = fixture();
    const legacy = buildDistanceMatrixSnapshot({
      ...content,
      provenance: {
        ...content.provenance,
        actualProvider: undefined,
        generationMode: undefined,
      },
    });
    matrices.findById.mockResolvedValue({ ...stored, ...legacy });
    const result = await service.run(input);
    expect(result.actualProvider).toBeNull();
    expect(result.matrixHash).toBe(stored.matrixHash);
  });

  it("does only the Hybrid call inside the timer, with no outbound calls or writes", async () => {
    const { service, input, clock, matrices, stored, cases, benchmark } =
      fixture();
    const originalFetch = globalThis.fetch;
    const fetch = vi
      .fn()
      .mockRejectedValue(new Error("Unexpected outbound request"));
    vi.stubGlobal("fetch", fetch);
    try {
      await service.run(input);
      const order = [
        cases.findById.mock.invocationCallOrder[0],
        matrices.findById.mock.invocationCallOrder[0],
        clock.mock.invocationCallOrder[0],
        vi.mocked(nearestNeighborTwoOpt).mock.invocationCallOrder[0],
        clock.mock.invocationCallOrder[1],
        vi.mocked(nearestNeighbor).mock.invocationCallOrder[0],
        ...vi.mocked(validateRouteResult).mock.invocationCallOrder,
      ];
      expect(order).toEqual(order.toSorted((a, b) => a - b));
      expect(new Set(order).size).toBe(8);
      expect(clock).toHaveBeenCalledTimes(2);
      expect(nearestNeighborTwoOpt).toHaveBeenCalledTimes(1);
      expect(nearestNeighbor).toHaveBeenCalledTimes(1);
      expect(validateRouteResult).toHaveBeenCalledTimes(2);
      const [[solverMatrix]] = vi.mocked(nearestNeighborTwoOpt).mock.calls;
      expect(vi.mocked(nearestNeighbor).mock.calls[0][0]).toBe(solverMatrix);
      expect(solverMatrix).toEqual(stored.matrix);
      expect(Object.isFrozen(solverMatrix)).toBe(true);
      expect(solverMatrix.every(Object.isFrozen)).toBe(true);
      expect(Object.isFrozen(benchmark.nodes)).toBe(true);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      vi.unstubAllGlobals();
    }
  });

  it("leaves repository snapshots unchanged even when callers hold mutable copies", async () => {
    const { service, input, benchmark, stored, cases, matrices } = fixture();
    const originalCase = structuredClone(benchmark);
    const originalMatrix = structuredClone(stored);
    cases.findById.mockResolvedValue(originalCase);
    matrices.findById.mockResolvedValue(originalMatrix);
    const result = await service.run(input);
    expect(originalCase).toEqual(benchmark);
    expect(originalMatrix).toEqual(stored);
    expect(result.evaluation.nodeOrder).not.toBe(originalMatrix.nodeOrder);
    expect(Object.isFrozen(result.evaluation.nodeOrder)).toBe(true);
    expect(Object.isFrozen(result.hybrid.route)).toBe(true);
  });
});

describe("Run Optimization failure boundaries", () => {
  it.each([
    ["malformed input", { expectedInputHash: "invalid" }],
    ["numeric ID", { distanceMatrixId: 1 }],
    ["noncanonical ID", { benchmarkCaseId: "001" }],
  ])("rejects %s before repository reads", async (_label, patch) => {
    const { service, input, cases, matrices, clock } = fixture();
    await expect(service.run({ ...input, ...patch })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(cases.findById).not.toHaveBeenCalled();
    expect(matrices.findById).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });

  it("distinguishes missing case from missing matrix", async () => {
    const first = fixture();
    first.cases.findById.mockResolvedValue(null);
    await expect(first.service.run(first.input)).rejects.toMatchObject({
      code: "BENCHMARK_CASE_NOT_FOUND",
    });
    expect(first.matrices.findById).not.toHaveBeenCalled();
    const second = fixture();
    second.matrices.findById.mockResolvedValue(null);
    await expect(second.service.run(second.input)).rejects.toMatchObject({
      code: "DISTANCE_MATRIX_NOT_FOUND",
    });
    expect(second.clock).not.toHaveBeenCalled();
  });

  it("rejects repository failures without leaking storage details", async () => {
    const { service, input, cases, matrices, clock } = fixture();
    cases.findById.mockRejectedValueOnce(new Error("Private details"));
    await expect(service.run(input)).rejects.toMatchObject({
      code: "UNAVAILABLE",
      message: "UNAVAILABLE",
    });
    cases.findById.mockRejectedValueOnce(
      new BenchmarkCaseError("CORRUPT_BENCHMARK_CASE"),
    );
    await expect(service.run(input)).rejects.toMatchObject({
      code: "BENCHMARK_INPUT_MISMATCH",
    });
    matrices.findById.mockRejectedValueOnce(
      new DistanceMatrixError("CORRUPT_MATRIX"),
    );
    await expect(service.run(input)).rejects.toMatchObject({
      code: "DISTANCE_MATRIX_INVALID",
    });
    expect(clock).not.toHaveBeenCalled();
  });

  it.each([
    { benchmarkCaseId: "100" },
    { id: "100" },
    { inputHash: "2".repeat(64) },
    { matrixHash: "2".repeat(64) },
    { matrix: [[0, 8, 6, 15], ...directed.slice(1)] },
  ])(
    "rejects inconsistent matrix identity or canonical content %j",
    async (patch) => {
      const { service, input, matrices, stored, clock } = fixture();
      matrices.findById.mockResolvedValue({ ...stored, ...patch });
      await expect(service.run(input)).rejects.toMatchObject({
        code: "BENCHMARK_INPUT_MISMATCH",
      });
      expect(clock).not.toHaveBeenCalled();
    },
  );

  it("rejects a stale expected hash and a corrupted frozen case", async () => {
    const { service, input, benchmark, cases, matrices, clock } = fixture();
    await expect(
      service.run({ ...input, expectedInputHash: "3".repeat(64) }),
    ).rejects.toMatchObject({ code: "BENCHMARK_INPUT_MISMATCH" });
    cases.findById.mockResolvedValue({
      ...benchmark,
      scenario: { ...benchmark.scenario, generationSeed: "3" },
    });
    await expect(service.run(input)).rejects.toMatchObject({
      code: "BENCHMARK_INPUT_MISMATCH",
    });
    expect(matrices.findById).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });

  it("rejects a self-consistent matrix hash with customer order different from the frozen case", async () => {
    const { service, input, content, stored, matrices, clock } = fixture();
    const permutation = [0, 2, 1, 3];
    const reordered = buildDistanceMatrixSnapshot({
      ...content,
      nodeOrder: permutation.map((from, index) => ({
        ...content.nodeOrder[from],
        index,
      })),
      snapping: permutation.map((from) => content.snapping[from]),
      matrix: permutation.map((from) =>
        permutation.map((to) => directed[from][to]),
      ),
    });
    matrices.findById.mockResolvedValue({ ...stored, ...reordered });
    await expect(
      service.run({ ...input, expectedMatrixHash: reordered.matrixHash }),
    ).rejects.toMatchObject({ code: "BENCHMARK_INPUT_MISMATCH" });
    expect(clock).not.toHaveBeenCalled();
  });

  it.each([
    ["shape", { matrix: [[0]] }, "DISTANCE_MATRIX_INVALID"],
    [
      "negative",
      { matrix: [[0, -1, 6, 15], ...directed.slice(1)] },
      "DISTANCE_MATRIX_INVALID",
    ],
    [
      "unreachable",
      { matrix: [[0, null, 6, 15], ...directed.slice(1)] },
      "DISTANCE_MATRIX_INVALID",
    ],
    [
      "nonfinite",
      { matrix: [[0, Infinity, 6, 15], ...directed.slice(1)] },
      "DISTANCE_MATRIX_INVALID",
    ],
    [
      "diagonal",
      { matrix: [[1, 6, 6, 15], ...directed.slice(1)] },
      "DISTANCE_MATRIX_INVALID",
    ],
    ["direction", { directed: false }, "DISTANCE_MATRIX_INVALID"],
    ["unit", { unit: "kilometer" }, "DISTANCE_MATRIX_INVALID"],
  ])("rejects invalid %s before timing", async (_label, patch, code) => {
    const { service, input, stored, matrices, clock } = fixture();
    matrices.findById.mockResolvedValue({
      ...stored,
      ...patch,
    } as StoredDistanceMatrix);
    await expect(service.run(input)).rejects.toMatchObject({ code });
    expect(clock).not.toHaveBeenCalled();
  });

  it("requires provider provenance to agree with the hashed endpoint", async () => {
    const { service, input, stored, matrices, clock } = fixture();
    matrices.findById.mockResolvedValue({
      ...stored,
      provenance: { ...stored.provenance, actualProvider: "osrm-plus" },
    });
    await expect(service.run(input)).rejects.toMatchObject({
      code: "BENCHMARK_INPUT_MISMATCH",
    });
    expect(clock).not.toHaveBeenCalled();
  });

  it.each([
    [{ route: [0, 1, 1, 2, 0] }],
    [{ route: [0, 3, 2, 1, 1], totalDistanceM: 24 }],
    [{ totalDistanceM: 23 }],
    [{ route: [0, 1, 3, 2, 0], totalDistanceM: 33 }],
    [
      {
        diagnostics: {
          nnInitialDistanceM: 26,
          twoOptPasses: 2,
          acceptedImprovements: 1,
        },
      },
    ],
  ])("rejects invalid Hybrid output %j", async (patch) => {
    const { service, input, stored } = fixture();
    const result = nearestNeighborTwoOpt(stored.matrix);
    vi.mocked(nearestNeighborTwoOpt).mockReturnValueOnce({
      ...result,
      ...patch,
    });
    await expect(service.run(input)).rejects.toMatchObject({
      code: "ALGORITHM_INVALID_ROUTE",
    });
  });

  it("rejects an invalid reconstructed NN route", async () => {
    const { service, input } = fixture();
    vi.mocked(nearestNeighbor).mockReturnValueOnce({
      route: [0, 1, 2, 3, 0],
      totalDistanceM: 26,
    });
    await expect(service.run(input)).rejects.toMatchObject({
      code: "ALGORITHM_INVALID_ROUTE",
    });
  });

  it("preserves the validated identity and internal cause of an interrupted solver", async () => {
    const { service, input } = fixture();
    const cause = new Error("Synthetic solver interruption");
    vi.mocked(nearestNeighborTwoOpt).mockImplementationOnce(() => {
      throw cause;
    });
    await expect(service.run(input)).rejects.toMatchObject({
      code: "BENCHMARK_RUN_FAILED",
      message: "BENCHMARK_RUN_FAILED",
      cause,
      runIdentity: {
        benchmarkCaseId,
        distanceMatrixId,
        inputHash: input.expectedInputHash,
        matrixHash: input.expectedMatrixHash,
      },
    });
    expect(nearestNeighbor).not.toHaveBeenCalled();
    expect(validateRouteResult).not.toHaveBeenCalled();
  });

  it("rejects overflowing route sums and backwards time readings", async () => {
    const huge = fixture([
      [0, Number.MAX_VALUE],
      [Number.MAX_VALUE, 0],
    ]);
    await expect(huge.service.run(huge.input)).rejects.toMatchObject({
      code: "ALGORITHM_NUMERICAL_ERROR",
    });
    const { service, input, clock } = fixture();
    clock.mockReturnValueOnce(10).mockReturnValueOnce(9);
    await expect(service.run(input)).rejects.toMatchObject({
      code: "BENCHMARK_RUN_FAILED",
    });
  });
});
