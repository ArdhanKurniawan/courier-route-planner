// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GET as recoverExperiment,
  POST as create,
} from "@/app/api/experiments/route";
import { GET as readExperiment } from "@/app/api/experiments/[id]/route";
import {
  GET as readAttempt,
  POST as execute,
} from "@/app/api/experiments/[id]/attempts/route";
import { HttpError } from "@/lib/http/request-security";
import { OptimizationResultError } from "@/lib/validation/optimization-result";

const calls = vi.hoisted(() => ({
  admin: vi.fn(),
  createExperiment: vi.fn(),
  executeAttempt: vi.fn(),
  recoverExperiment: vi.fn(),
  recoverAttempt: vi.fn(),
  findExperiment: vi.fn(),
  findAttemptBySlot: vi.fn(),
}));
vi.mock("@/lib/security/admin", () => ({ requireAdmin: calls.admin }));
vi.mock("@/db/repositories/benchmark-case-repository", () => ({
  createBenchmarkCaseRepository: vi.fn(),
}));
vi.mock("@/db/repositories/distance-matrix-repository", () => ({
  createDistanceMatrixRepository: vi.fn(),
}));
vi.mock("@/db/repositories/optimization-result-repository", () => ({
  createOptimizationResultRepository: () => calls,
}));
vi.mock("@/application/optimization/optimization-result-service", () => ({
  createOptimizationResultService: () => calls,
}));
vi.mock("@/application/optimization/run-optimization-service", () => ({
  createRunOptimizationService: () => ({ run: vi.fn() }),
}));

const origin = "https://testing.example.test";
const id = "9007199254740993";
const requestId = "dcdfdb87-e66a-4a7b-9eeb-49eba5a61c00";
const identity = {
  requestId,
  benchmarkCaseId: id,
  distanceMatrixId: "9007199254740994",
  expectedInputHash: "a".repeat(64),
  expectedMatrixHash: "b".repeat(64),
};
const slot = { requestId, runNumber: 1, attemptNumber: 1 };
const root = "/api/experiments";
const attempts = root + "/" + id + "/attempts";
const context = { params: Promise.resolve({ id }) };

function get(path: string) {
  return new Request(origin + path);
}

function post(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return new Request(origin + path, {
    method: "POST",
    headers: {
      origin,
      host: "testing.example.test",
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  calls.admin.mockResolvedValue({ origin });
});

describe("optimization API boundary", () => {
  it.each([401, 403])(
    "requires admin on all reads and writes (%s)",
    async (status) => {
      calls.admin.mockRejectedValue(
        new HttpError(status, "DENIED", "Access denied."),
      );
      const responses = await Promise.all([
        create(post(root, identity)),
        recoverExperiment(get(root + "?requestId=" + requestId)),
        readExperiment(get(root + "/" + id), context),
        execute(post(attempts, slot), context),
        readAttempt(get(attempts + "?requestId=" + requestId), context),
      ]);
      for (const response of responses) {
        expect(response.status).toBe(status);
        expect(response.headers.get("cache-control")).toBe("private, no-store");
      }
      expect(
        Object.entries(calls)
          .filter(([key]) => key !== "admin")
          .every(([, call]) => call.mock.calls.length === 0),
      ).toBe(true);
    },
  );

  it.each([
    ["origin", "https://untrusted.example"],
    ["host", "untrusted.example"],
    ["sec-fetch-site", "cross-site"],
  ])(
    "rejects invalid Origin or Host before creating or executing",
    async (name, value) => {
      const headers = { [name]: value };
      expect(
        (await create(post(root, identity, headers))).status,
      ).toBe(403);
      expect(
        (
          await execute(
            post(attempts, slot, headers),
            context,
          )
        ).status,
      ).toBe(403);
      expect(calls.createExperiment).not.toHaveBeenCalled();
      expect(calls.executeAttempt).not.toHaveBeenCalled();
    },
  );

  it("rejects client matrices, algorithms, metrics, and numeric IDs", async () => {
    for (const extra of [
      { matrix: [[0]] },
      { algorithm: "ACO" },
      { distanceMatrixId: 90001 },
    ]) {
      expect((await create(post(root, { ...identity, ...extra }))).status).toBe(
        400,
      );
    }
    expect(
      (await execute(post(attempts, { ...slot, metrics: {} }), context)).status,
    ).toBe(400);
    expect(
      (await execute(post(attempts, { ...slot, experimentId: id }), context))
        .status,
    ).toBe(400);
    expect(calls.createExperiment).not.toHaveBeenCalled();
    expect(calls.executeAttempt).not.toHaveBeenCalled();
  });

  it("passes strict string IDs and request UUIDs to the existing service on every replay", async () => {
    calls.createExperiment.mockResolvedValue({ id, algorithm: "NN_2OPT" });
    calls.executeAttempt.mockResolvedValue({ id, status: "succeeded" });
    for (let index = 0; index < 2; index++) {
      const experiment = await create(post(root, identity));
      const result = await execute(post(attempts, slot), context);
      expect(experiment.status).toBe(201);
      expect(result.status).toBe(201);
      expect(await experiment.json()).toEqual({
        data: { id, algorithm: "NN_2OPT" },
      });
      expect(await result.json()).toEqual({
        data: { id, status: "succeeded" },
      });
    }
    expect(calls.createExperiment.mock.calls).toEqual([[identity], [identity]]);
    expect(calls.executeAttempt.mock.calls).toEqual([
      [{ ...slot, experimentId: id }],
      [{ ...slot, experimentId: id }],
    ]);
  });

  it.each([
    ["BENCHMARK_INPUT_MISMATCH", 409],
    ["EXPERIMENT_NOT_FOUND", 404],
    ["REQUEST_CONFLICT", 409],
    ["ATTEMPT_CONFLICT", 409],
    ["COMMIT_UNKNOWN", 503],
    ["ROLLBACK_UNKNOWN", 503],
  ] as const)(
    "maps %s without invoking another mutation",
    async (code, status) => {
      calls.executeAttempt.mockRejectedValueOnce(
        new OptimizationResultError(code, requestId),
      );
      const response = await execute(post(attempts, slot), context);
      expect(response.status).toBe(status);
      expect((await response.json()).error.code).toBe(code);
      expect(calls.executeAttempt).toHaveBeenCalledOnce();
      expect(calls.recoverAttempt).not.toHaveBeenCalled();
    },
  );

  it("recovers only via GET and rejects mixed or repeated read queries", async () => {
    calls.recoverExperiment.mockResolvedValue(null);
    calls.recoverAttempt.mockResolvedValue({ id });
    calls.findExperiment.mockResolvedValue({ id });
    calls.findAttemptBySlot.mockResolvedValue({ id });
    expect(
      await (
        await recoverExperiment(get(root + "?requestId=" + requestId))
      ).json(),
    ).toEqual({ data: null });
    expect(
      await (
        await readAttempt(get(attempts + "?requestId=" + requestId), context)
      ).json(),
    ).toEqual({ data: { id } });
    expect(
      await (await readExperiment(get(root + "/" + id), context)).json(),
    ).toEqual({ data: { id } });
    expect(
      await (
        await readAttempt(
          get(attempts + "?runNumber=1&attemptNumber=2"),
          context,
        )
      ).json(),
    ).toEqual({ data: { id } });
    expect(
      (
        await readAttempt(
          get(attempts + "?requestId=" + requestId + "&runNumber=1"),
          context,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await recoverExperiment(
          get(root + "?requestId=" + requestId + "&requestId=" + requestId),
        )
      ).status,
    ).toBe(400);
    expect(calls.recoverAttempt).toHaveBeenCalledWith(id, requestId);
    expect(calls.findAttemptBySlot).toHaveBeenCalledWith(id, 1, 2);
    expect(calls.createExperiment).not.toHaveBeenCalled();
    expect(calls.executeAttempt).not.toHaveBeenCalled();
  });

  it("sanitizes unknown errors", async () => {
    calls.createExperiment.mockRejectedValue(
      new Error("private driver detail"),
    );
    const response = await create(post(root, identity));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private driver detail");
  });
});
