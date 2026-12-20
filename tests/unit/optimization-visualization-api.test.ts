// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/experiments/[id]/attempts/[requestId]/visualization/route";
import { HttpError } from "@/lib/http/request-security";
import { POST } from "@/app/api/experiments/[id]/attempts/[requestId]/road-geometry/route";
import {
  attemptId,
  attemptUuid,
  baseline,
  experimentId,
  frozenOptimizationFixture,
  hybrid,
} from "../fixtures/frozen-optimization";

const fakes = vi.hoisted(() => ({
  auth: vi.fn(),
  network: vi.fn(() => {
    throw new Error("No live network.");
  }),
  run: vi.fn(),
  cases: { findById: vi.fn() },
  matrices: { findById: vi.fn() },
  results: {
    findExperiment: vi.fn(),
    findAttemptByRequestId: vi.fn(),
    appendAttempt: vi.fn(),
    appendExperiment: vi.fn(),
  },
}));
vi.mock("@/lib/security/admin", () => ({ requireAdmin: fakes.auth }));
vi.mock("@/application/optimization/run-optimization-service", () => ({
  createRunOptimizationService: () => ({ run: fakes.run }),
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

const fixture = frozenOptimizationFixture();
const path =
  "/api/experiments/" +
  experimentId +
  "/attempts/" +
  attemptUuid +
  "/visualization";
async function read(query = "", id = experimentId, requestId = attemptUuid) {
  return GET(new Request("https://testing.example.test" + path + query), {
    params: Promise.resolve({ id, requestId }),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fakes.network);
  fakes.auth.mockResolvedValue({ origin: "https://testing.example.test" });
  fakes.cases.findById.mockResolvedValue(fixture.archived);
  fakes.matrices.findById.mockResolvedValue(fixture.matrix);
  fakes.results.findExperiment.mockResolvedValue(fixture.experiment);
  fakes.results.findAttemptByRequestId.mockResolvedValue(fixture.attempt);
});
afterEach(() => {
  expect(fakes.run).not.toHaveBeenCalled();
  expect(fakes.results.appendAttempt).not.toHaveBeenCalled();
  expect(fakes.results.appendExperiment).not.toHaveBeenCalled();
  expect(fakes.network).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function enableRoadGeometry() {
  for (const [key, value] of Object.entries({
    APP_ENV: "testing",
    NODE_ENV: "production",
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_TARGET_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "testing",
    DISTANCE_MATRIX_JUST_ROUTING_API_KEY: "synthetic-key",
    ROAD_GEOMETRY_JUST_ROUTING_VERIFIED: "1",
    ROAD_GEOMETRY_EXPERIMENT_ID: undefined,
    ROAD_GEOMETRY_ATTEMPT_REQUEST_ID: undefined,
  })) vi.stubEnv(key, value);
}

it("advertises different verified stored experiments and attempts with one flag", async () => {
  enableRoadGeometry();
  for (const [id, requestId] of [
    [experimentId, attemptUuid],
    [experimentId, "4081d131-7d98-451c-bb98-d7e1bae77a3f"],
    ["16", attemptUuid],
  ]) {
    fakes.results.findExperiment.mockResolvedValue({ ...fixture.experiment, id });
    fakes.results.findAttemptByRequestId.mockResolvedValue({
      ...fixture.attempt, experimentId: id, requestId,
    });
    const response = await read("", id, requestId);
    expect(response.status).toBe(200);
    expect((await response.json()).data).toMatchObject({
      experimentId: id, requestId, roadGeometryAvailable: true,
    });
  }
});

it("advertises only eligible academic Production results and fails closed before dispatch", async () => {
  enableRoadGeometry();
  vi.stubEnv("APP_ENV", "production");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
  expect((await (await read()).json()).data.roadGeometryAvailable).toBe(false);
  function post() {
    return POST(new Request("https://testing.example.test" + path, {
      method: "POST",
      headers: { origin: "https://testing.example.test", host: "testing.example.test", "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "baseline", benchmarkCaseId: fixture.experiment.benchmarkCaseId,
        distanceMatrixId: fixture.experiment.distanceMatrixId,
        inputHash: fixture.experiment.inputHash, matrixHash: fixture.experiment.matrixHash,
      }),
    }), { params: Promise.resolve({ id: experimentId, requestId: attemptUuid }) });
  }
  expect((await (await post()).json()).data.reason).toBe("DISABLED");
  vi.stubEnv("DISTANCE_MATRIX_PRODUCTION_ACADEMIC", "1");
  vi.stubEnv("DATABASE_URL", "mysql://app:synthetic@production.example.test:4000/courier_route_planner_production");
  vi.stubEnv("DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS", "3");
  expect((await (await read()).json()).data.roadGeometryAvailable).toBe(false);
  expect((await (await post()).json()).data.reason).toBe("NOT_APPROVED");
  vi.stubEnv("DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS", "11");
  expect((await (await read()).json()).data.roadGeometryAvailable).toBe(true);
  fakes.matrices.findById.mockResolvedValue({ ...fixture.matrix, matrixHash: "0".repeat(64) });
  expect((await post()).status).toBe(409);
});

it("reads only the scoped frozen result, preserving the directed closed tours", async () => {
  const res = await read();
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect((await res.json()).data).toEqual({
    experimentId,
    attemptId,
    requestId: attemptUuid,
    benchmarkCaseId: fixture.experiment.benchmarkCaseId,
    distanceMatrixId: fixture.experiment.distanceMatrixId,
    inputHash: fixture.experiment.inputHash,
    matrixHash: fixture.experiment.matrixHash,
    points: fixture.nodes,
    routes: { baseline, hybrid },
    geometryUnavailable: "DISABLED",
    roadGeometryAvailable: false,
  });
  expect(fakes.results.findAttemptByRequestId).toHaveBeenCalledWith(
    experimentId,
    attemptUuid,
  );
  expect(fakes.matrices.findById).toHaveBeenCalledWith(
    fixture.experiment.benchmarkCaseId,
    fixture.experiment.distanceMatrixId,
  );
});

it.each([401, 403])(
  "requires admin before any repository lookup (%i)",
  async (status) => {
    fakes.auth.mockRejectedValue(
      new HttpError(status, "DENIED", "Access denied."),
    );
    const res = await read();
    expect(res.status).toBe(status);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect((await res.json()).data).toBeUndefined();
    expect(fakes.results.findExperiment).not.toHaveBeenCalled();
  },
);

it.each([
  ["?latitude=0"],
  ["?matrixHash=" + "a".repeat(64)],
  ["?provider=https://example.test"],
  ["", "001"],
  ["", experimentId, "not-a-uuid"],
])(
  "rejects arbitrary query data and noncanonical IDs",
  async (query, id = experimentId, requestId = attemptUuid) => {
    expect((await read(query, id, requestId)).status).toBe(400);
    expect(fakes.results.findExperiment).not.toHaveBeenCalled();
  },
);

it("reports a missing experiment or attempt without reading the snapshots", async () => {
  fakes.results.findExperiment.mockResolvedValueOnce(null);
  expect((await read()).status).toBe(404);
  fakes.results.findAttemptByRequestId.mockResolvedValueOnce(null);
  expect((await read()).status).toBe(404);
  expect(fakes.cases.findById).not.toHaveBeenCalled();
});

it("rejects failed and cross-experiment attempts", async () => {
  const { attempt } = fixture;
  fakes.results.findAttemptByRequestId.mockResolvedValueOnce({
    ...attempt,
    status: "failed",
    metrics: null,
    routePoints: [],
    failureCode: "BENCHMARK_RUN_FAILED",
  });
  expect((await read()).status).toBe(409);
  fakes.results.findAttemptByRequestId.mockResolvedValueOnce({
    ...attempt,
    experimentId: "15",
  });
  expect((await read()).status).toBe(503);
  expect(fakes.cases.findById).not.toHaveBeenCalled();
});

it("fails closed on stale hashes, cross-case matrices, and invalid node mappings", async () => {
  const { experiment, matrix } = fixture;
  fakes.results.findExperiment.mockResolvedValueOnce({
    ...experiment,
    matrixHash: "a".repeat(64),
  });
  expect((await read()).status).toBe(409);
  fakes.matrices.findById.mockResolvedValueOnce({
    ...matrix,
    benchmarkCaseId: "23",
  });
  expect((await read()).status).toBe(409);
  fakes.matrices.findById.mockResolvedValueOnce({
    ...matrix,
    nodeOrder: [...matrix.nodeOrder].reverse(),
  });
  expect((await read()).status).toBe(409);
});

it("rejects malformed tours and individual directed leg changes even with the same total", async () => {
  const { attempt } = fixture;
  const points = attempt.routePoints.map((point, index) =>
    index === 9 ? { ...point, nodeIndex: 1 } : point,
  );
  fakes.results.findAttemptByRequestId.mockResolvedValueOnce({
    ...attempt,
    routePoints: points,
  });
  expect((await read()).status).toBe(503);
  const swappedCosts = attempt.routePoints.map((point, index) =>
    index === 1
      ? { ...point, distanceFromPreviousM: 4 }
      : index === 2
        ? { ...point, distanceFromPreviousM: 6 }
        : point,
  );
  fakes.results.findAttemptByRequestId.mockResolvedValueOnce({
    ...attempt,
    routePoints: swappedCosts,
  });
  expect((await read()).status).toBe(503);
});

it("makes unknown legacy provenance explicit and hides internal errors", async () => {
  const legacy = frozenOptimizationFixture({ legacy: true });
  fakes.results.findExperiment.mockResolvedValueOnce(legacy.experiment);
  fakes.matrices.findById.mockResolvedValueOnce(legacy.matrix);
  expect((await (await read()).json()).data.geometryUnavailable).toBe(
    "PROVENANCE_UNAVAILABLE",
  );
  fakes.results.findAttemptByRequestId.mockRejectedValueOnce(
    new Error("internal driver details"),
  );
  const failed = await read();
  expect(failed.status).toBe(503);
  expect(await failed.text()).not.toContain("internal driver details");
});
