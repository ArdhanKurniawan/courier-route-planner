// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as create, GET as recover } from "@/app/api/experiments/route";
import {
  POST as execute,
  GET as read,
} from "@/app/api/experiments/[id]/attempts/route";
import { buildBenchmarkInput } from "@/domain/benchmark-input";
import { buildDistanceMatrixSnapshot } from "@/domain/distance-matrix";
import type {
  ExperimentDefinition,
  NewExperimentAttempt,
} from "@/lib/validation/optimization-result";

const fakes = vi.hoisted(() => ({
  cases: { findById: vi.fn() },
  matrices: { findById: vi.fn() },
  results: {
    findExperiment: vi.fn(),
    findExperimentByRequestId: vi.fn(),
    appendExperiment: vi.fn(),
    findAttemptByRequestId: vi.fn(),
    findAttemptBySlot: vi.fn(),
    appendAttempt: vi.fn(),
  },
}));
vi.mock("@/lib/security/admin", () => ({
  requireAdmin: async () => ({ origin: "https://testing.example.test" }),
}));
vi.mock("@/db/repositories/benchmark-case-repository", () => ({
  createBenchmarkCaseRepository: () => fakes.cases,
}));
vi.mock("@/db/repositories/distance-matrix-repository", () => ({
  createDistanceMatrixRepository: () => fakes.matrices,
}));
vi.mock("@/db/repositories/optimization-result-repository", () => ({
  createOptimizationResultRepository: () => fakes.results,
}));

const origin = "https://testing.example.test";
const benchmarkCaseId = "9007199254740993";
const distanceMatrixId = "9007199254740994";
const experimentId = "9007199254740995";
const attemptId = "9007199254740996";
const createUuid = "dcdfdb87-e66a-4a7b-9eeb-49eba5a61c00";
const attemptUuid = "2df2b8b9-9783-4e4c-ae69-e2eede51c064";
const otherUuid = "841beba3-184f-4435-8c59-9b7372e691c4";
const frozenAt = "2026-11-29T10:00:00.000Z";
const cases = "/api/experiments";
const attempts = cases + "/" + experimentId + "/attempts";
const context = { params: Promise.resolve({ id: experimentId }) };
const createWire = { requestId: createUuid, benchmarkCaseId, distanceMatrixId };
const attemptWire = { requestId: attemptUuid, runNumber: 1, attemptNumber: 1 };
const network = vi.fn(() => {
  throw new Error("Offline fixture may not access the network.");
});

// Synthetic matrix and provenance fixtures exist in memory for this test only.
const benchmark = buildBenchmarkInput({
  scenario: {
    id: "1",
    depotId: "2",
    name: "Synthetic",
    distributionPattern: "random",
    customerCount: 3,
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
  orders: ["3", "4", "5"].map((id) => ({
    id,
    scenarioId: "1",
    orderCode: "QA-" + id,
    customerName: "Synthetic",
    address: null,
    latitude: -7,
    longitude: 110,
    source: "manual",
  })),
  provenance: { benchmarkCaseId, frozenAt },
});
const nodeOrder = benchmark.nodes.map(
  ({ id, index, kind, latitude, longitude }) => ({
    id,
    index,
    kind,
    latitude,
    longitude,
  }),
);
const matrix = {
  ...buildDistanceMatrixSnapshot({
    version: "distance-matrix/v1",
    provider: "osrm",
    endpoint: "https://api.justrouting.tech/",
    profile: "driving",
    options: { annotations: "distance", generateHints: false, snapRadiusM: 20 },
    unit: "meter",
    directed: true,
    inputHash: benchmark.inputHash,
    nodeOrder,
    matrix: [
      [0, 6, 6, 15],
      [1, 0, 4, 12],
      [11, 4, 0, 13],
      [4, 7, 4, 0],
    ],
    snapping: nodeOrder.map(({ latitude, longitude }) => ({
      source: { latitude, longitude, distanceM: 0 },
      destination: { latitude, longitude, distanceM: 0 },
    })),
    provenance: {
      generatedAt: frozenAt,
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
  requestId: otherUuid,
};
const input = {
  ...createWire,
  expectedInputHash: benchmark.inputHash,
  expectedMatrixHash: matrix.matrixHash,
};

function post(url: string, body: unknown) {
  return new Request(origin + url, {
    method: "POST",
    headers: {
      origin,
      host: "testing.example.test",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", network);
  fakes.cases.findById.mockResolvedValue(benchmark);
  fakes.matrices.findById.mockResolvedValue(matrix);
  fakes.results.findExperimentByRequestId.mockResolvedValue(null);
  fakes.results.findAttemptByRequestId.mockResolvedValue(null);
  fakes.results.findAttemptBySlot.mockResolvedValue(null);
  fakes.results.appendExperiment.mockImplementation(
    async (definition: ExperimentDefinition) => {
      const saved = { ...definition, id: experimentId };
      fakes.results.findExperimentByRequestId.mockResolvedValue(saved);
      fakes.results.findExperiment.mockResolvedValue(saved);
      return saved;
    },
  );
  fakes.results.appendAttempt.mockImplementation(
    async (_, specimen: NewExperimentAttempt) => {
      const saved = { ...specimen, id: attemptId };
      fakes.results.findAttemptByRequestId.mockImplementation(
        async (_id, uuid) => (uuid === attemptUuid ? saved : null),
      );
      fakes.results.findAttemptBySlot.mockResolvedValue(saved);
      return saved;
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it("wires authenticated HTTP through the real services and solver with only repository mocks", async () => {
  const created = await (await create(post(cases, input))).json();
  expect(created.data).toMatchObject({
    id: experimentId,
    benchmarkCaseId,
    distanceMatrixId,
    algorithm: "NN_2OPT",
    algorithmVersion: "nn-two-opt/v1",
  });
  expect(await (await create(post(cases, input))).json()).toEqual(created);
  expect(
    await (
      await recover(new Request(origin + cases + "?requestId=" + createUuid))
    ).json(),
  ).toEqual(created);
  const saved = await (
    await execute(post(attempts, attemptWire), context)
  ).json();
  expect(saved.data).toMatchObject({
    status: "succeeded",
    timingKind: "operational-demo",
    metrics: { baselineDistanceM: 27, hybridDistanceM: 24, distanceSavedM: 3 },
  });
  expect(saved.data.routePoints).toHaveLength(10);
  expect(
    await (await execute(post(attempts, attemptWire), context)).json(),
  ).toEqual(saved);
  expect(
    (
      await execute(
        post(attempts, { ...attemptWire, requestId: otherUuid }),
        context,
      )
    ).status,
  ).toBe(409);
  expect(
    await (
      await read(
        new Request(origin + attempts + "?requestId=" + attemptUuid),
        context,
      )
    ).json(),
  ).toEqual(saved);
  expect(fakes.results.appendExperiment).toHaveBeenCalledOnce();
  expect(fakes.results.appendAttempt).toHaveBeenCalledOnce();
  expect(network).not.toHaveBeenCalled();
});

it.each([
  "missing case",
  "missing matrix",
  "cross-case matrix",
  "stale input hash",
  "stale matrix hash",
])("rejects %s through the real service without a write", async (failure) => {
  if (failure === "missing case") fakes.cases.findById.mockResolvedValue(null);
  if (failure === "missing matrix")
    fakes.matrices.findById.mockResolvedValue(null);
  if (failure === "cross-case matrix")
    fakes.matrices.findById.mockResolvedValue({
      ...matrix,
      benchmarkCaseId: "46",
    });
  const request = {
    ...input,
    expectedInputHash:
      failure === "stale input hash" ? "0".repeat(64) : input.expectedInputHash,
    expectedMatrixHash:
      failure === "stale matrix hash"
        ? "0".repeat(64)
        : input.expectedMatrixHash,
  };
  const response = await create(post(cases, request));
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe("BENCHMARK_INPUT_MISMATCH");
  expect(fakes.results.appendExperiment).not.toHaveBeenCalled();
  expect(network).not.toHaveBeenCalled();
});
