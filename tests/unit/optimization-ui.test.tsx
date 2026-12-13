import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OptimizationPanel from "@/components/optimization/optimization-panel";
import type {
  StoredExperiment,
  StoredExperimentAttempt,
} from "@/lib/validation/optimization-result";

const mocks = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => {
  const router = { replace: mocks.replace };
  return { useRouter: () => router };
});

const caseId = "9007199254740993";
const matrixId = "9007199254740994";
const experimentId = "9007199254740995";
const inputHash = "a".repeat(64);
const matrixHash = "b".repeat(64);
const timestamp = "2026-11-29T10:00:00.000Z";
const cases = [
  {
    id: caseId,
    scenarioId: "36",
    scenarioName: "QA Simulasi",
    inputHash,
    actualOrderCount: 3,
    pointCount: 4,
    frozenAt: timestamp,
  },
];
const matrices = [
  {
    id: matrixId,
    benchmarkCaseId: caseId,
    provider: "osrm",
    actualProvider: "just-routing",
    profile: "driving",
    inputHash,
    matrixHash,
    generatedAt: timestamp,
    pointCount: 4,
    zeroPairCount: 0,
  },
];
const nodes = ["1", "2", "3", "4"].map((id, index) => ({
  id,
  index,
  kind: index === 0 ? "depot" : "order",
  latitude: -7,
  longitude: 110,
}));
const matrixDetail = {
  ...matrices[0],
  version: "distance-matrix/v1",
  directed: true,
  unit: "meter",
  matrix: [
    [0, 6, 6, 15],
    [1, 0, 4, 12],
    [11, 4, 0, 13],
    [4, 7, 4, 0],
  ],
  nodeOrder: nodes,
  provenance: { generatedAt: timestamp, actualProvider: "just-routing" },
  options: { snapRadiusM: 15 },
  snapping: nodes.map(() => ({
    source: { distanceM: 0 },
    destination: { distanceM: 0 },
  })),
  zeroPairs: [],
  comparisonEligible: true,
};
const root = "/api/experiments";
const matrixPath = "/api/benchmark-cases/" + caseId + "/distance-matrices";
const attempts = root + "/" + experimentId + "/attempts";
const http = vi.fn<typeof fetch>();
let experiment: StoredExperiment | undefined;
let result: StoredExperimentAttempt | undefined;
let matrixResponse: unknown[] = matrices;
let caseResponse: unknown[] = cases;

const json = (data: unknown) => Response.json({ data });
const error = (code: string, status: number) =>
  Response.json({ error: { code, message: "safe" } }, { status });

function routedFetch(
  overrides: (
    path: string,
    method: string,
    init?: RequestInit,
  ) => Response | Promise<Response> | undefined = () => undefined,
) {
  http.mockImplementation(async (url, init) => {
    const path = String(url);
    const method = init?.method ?? "GET";
    const override = overrides(path, method, init);
    if (override) return override;
    if (path === "/api/benchmark-cases")
      return Response.json({ data: caseResponse, nextCursor: null });
    if (path === matrixPath)
      return Response.json({ data: matrixResponse, nextCursor: null });
    if (path === matrixPath + "/" + matrixId) return json(matrixDetail);
    if (path === root && method === "POST") {
      const body = JSON.parse(String(init?.body));
      experiment = {
        id: experimentId,
        requestId: body.requestId,
        benchmarkCaseId: caseId,
        distanceMatrixId: matrixId,
        inputHash,
        matrixHash,
        algorithm: "NN_2OPT",
        algorithmVersion: "nn-two-opt/v1",
        createdAt: timestamp,
      };
      return json(experiment);
    }
    if (path === attempts && method === "POST") {
      result = attempt(JSON.parse(String(init?.body)).requestId);
      return json(result);
    }
    if (path.startsWith(root + "?requestId=")) return json(experiment ?? null);
    if (path.startsWith(attempts + "?requestId=")) return json(result ?? null);
    throw new Error("Unexpected network request: " + method + " " + path);
  });
}

function attempt(requestId: string): StoredExperimentAttempt {
  const routes = [
    {
      kind: "baseline" as const,
      nodes: [0, 1, 2, 3, 0],
      legs: [null, 6, 4, 13, 4],
    },
    {
      kind: "hybrid" as const,
      nodes: [0, 3, 2, 1, 0],
      legs: [null, 15, 4, 4, 1],
    },
  ];
  return {
    id: "9007199254740996",
    experimentId,
    requestId,
    benchmarkCaseId: caseId,
    runNumber: 1,
    attemptNumber: 1,
    status: "succeeded",
    timingKind: "operational-demo",
    startedAt: timestamp,
    completedAt: timestamp,
    failureCode: null,
    metrics: {
      baselineDistanceM: 27,
      hybridDistanceM: 24,
      distanceSavedM: 3,
      improvementPercentage: 100 * (3 / 27),
      executionTimeMs: 1.25,
      customerCount: 3,
      visitedCustomerCount: 3,
      routeValid: true,
      twoOptPasses: 2,
      acceptedImprovements: 1,
    },
    routePoints: routes.flatMap(({ kind, nodes, legs }) =>
      nodes.map((nodeIndex, sequenceNumber) => ({
        routeKind: kind,
        nodeIndex,
        sequenceNumber,
        distanceFromPreviousM: legs[sequenceNumber],
      })),
    ),
  };
}

const posts = () =>
  http.mock.calls.filter(([, init]) => init?.method === "POST");

async function selectMatrix() {
  fireEvent.change(
    await screen.findByRole("combobox", { name: "Benchmark Case" }),
    { target: { value: caseId } },
  );
  await screen.findByRole("option", { name: new RegExp(matrixId) });
  fireEvent.change(screen.getByRole("combobox", { name: "Distance Matrix" }), {
    target: { value: matrixId },
  });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Run Optimization" }),
    ).toBeEnabled(),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  vi.stubGlobal("fetch", http);
  caseResponse = cases;
  matrixResponse = matrices;
  experiment = undefined;
  result = undefined;
  routedFetch();
});
afterEach(() => vi.unstubAllGlobals());

describe("Run Optimization panel", () => {
  it("shows empty or missing snapshot states without mutations or provider calls", async () => {
    caseResponse = [];
    const { unmount } = render(<OptimizationPanel />);
    expect(
      await screen.findByText(/Belum ada Benchmark Case/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Run Optimization" }),
    ).toBeDisabled();
    unmount();

    caseResponse = cases;
    matrixResponse = [];
    render(<OptimizationPanel />);
    fireEvent.change(
      await screen.findByRole("combobox", { name: "Benchmark Case" }),
      { target: { value: caseId } },
    );
    expect(
      await screen.findByText(/Belum ada Distance Matrix tersimpan/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Buka Benchmark Case/ }),
    ).toHaveAttribute("href", "/benchmark-cases/" + caseId);
    expect(
      screen.getByRole("button", { name: "Run Optimization" }),
    ).toBeDisabled();
    expect(posts()).toHaveLength(0);
    expect(http.mock.calls.map(([url]) => url)).toEqual([
      "/api/benchmark-cases",
      "/api/benchmark-cases",
      matrixPath,
    ]);
  });

  it("renders server metrics and makes only one request per stage on duplicate submission", async () => {
    render(<OptimizationPanel />);
    await selectMatrix();
    const run = screen.getByRole("button", { name: "Run Optimization" });
    act(() => {
      run.click();
      run.click();
    });
    const summary = await screen.findByRole("region", {
      name: "Hasil optimasi",
    });
    expect(within(summary).getByText("27 m")).toBeInTheDocument();
    expect(within(summary).getByText("24 m")).toBeInTheDocument();
    expect(within(summary).getByText("3 m")).toBeInTheDocument();
    expect(within(summary).getByText("1,25 ms")).toBeInTheDocument();
    expect(within(summary).getByText("operational-demo")).toBeInTheDocument();
    expect(within(summary).getByText("0 → 3 → 2 → 1 → 0")).toBeInTheDocument();
    expect(posts().map(([path]) => path)).toEqual([root, attempts]);
    const create = JSON.parse(String(posts()[0][1]?.body));
    const execute = JSON.parse(String(posts()[1][1]?.body));
    expect(create).toEqual({
      requestId: expect.any(String),
      benchmarkCaseId: caseId,
      distanceMatrixId: matrixId,
      expectedInputHash: inputHash,
      expectedMatrixHash: matrixHash,
    });
    expect(execute).toEqual({
      requestId: expect.any(String),
      runNumber: 1,
      attemptNumber: 1,
    });
    expect(create.requestId).not.toBe(execute.requestId);
    fireEvent.click(screen.getByRole("button", { name: "Baca ulang hasil" }));
    await waitFor(() =>
      expect(
        http.mock.calls.some(
          ([path]) => path === attempts + "?requestId=" + execute.requestId,
        ),
      ).toBe(true),
    );
    expect(posts()).toHaveLength(2);
  });

  it("recovers an ambiguous attempt by GET with the original UUID after remount", async () => {
    routedFetch((path, method, init) => {
      if (method === "POST" && path === attempts) {
        result = attempt(JSON.parse(String(init?.body)).requestId);
        return error("COMMIT_UNKNOWN", 503);
      }
    });
    const { unmount } = render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    expect(
      await screen.findByText(/Hasil permintaan belum pasti/),
    ).toBeInTheDocument();
    unmount();
    render(<OptimizationPanel />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Periksa hasil tersimpan" }),
    );
    expect(await screen.findByText("24 m")).toBeInTheDocument();
    const attemptRequestId = JSON.parse(String(posts()[1][1]?.body)).requestId;
    expect(
      http.mock.calls.some(
        ([path]) => path === attempts + "?requestId=" + attemptRequestId,
      ),
    ).toBe(true);
    expect(posts()).toHaveLength(2);
  });

  it("recovers an ambiguous experiment without automatically executing the attempt", async () => {
    routedFetch((path, method, init) => {
      if (method === "POST" && path === root) {
        const body = JSON.parse(String(init?.body));
        experiment = {
          id: experimentId,
          requestId: body.requestId,
          benchmarkCaseId: caseId,
          distanceMatrixId: matrixId,
          inputHash,
          matrixHash,
          algorithm: "NN_2OPT",
          algorithmVersion: "nn-two-opt/v1",
          createdAt: timestamp,
        };
        return error("ROLLBACK_UNKNOWN", 503);
      }
    });
    render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Periksa hasil tersimpan" }),
    );
    const continueRun = await screen.findByRole("button", {
      name: "Lanjutkan optimasi",
    });
    expect(posts()).toHaveLength(1);
    fireEvent.click(continueRun);
    expect(await screen.findByText("24 m")).toBeInTheDocument();
    expect(posts()).toHaveLength(2);
  });

  it("reports a conflict separately and never retries the POST", async () => {
    routedFetch((path, method) =>
      path === attempts && method === "POST"
        ? error("ATTEMPT_CONFLICT", 409)
        : undefined,
    );
    render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent(/Konflik/);
    expect(notice).toHaveTextContent(experimentId);
    expect(posts()).toHaveLength(2);
  });

  it("keeps the committed experiment and attempt UUID across a session expiry", async () => {
    routedFetch((path, method) =>
      path === attempts && method === "POST"
        ? error("UNAUTHORIZED", 401)
        : undefined,
    );
    const { unmount } = render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    const originalAttempt = posts()[1][1]?.body;
    expect(posts().map(([path]) => path)).toEqual([root, attempts]);
    unmount();

    routedFetch();
    render(<OptimizationPanel />);
    const resume = await screen.findByRole("button", {
      name: "Lanjutkan optimasi",
    });
    expect(posts()).toHaveLength(2);
    fireEvent.click(resume);
    expect(await screen.findByText("24 m")).toBeInTheDocument();
    expect(posts().map(([path]) => path)).toEqual([root, attempts, attempts]);
    expect(posts()[2][1]?.body).toBe(originalAttempt);
  });

  it("keeps the UUID when an unexpected status makes a rejection ambiguous", async () => {
    routedFetch((path, method) =>
      path === attempts && method === "POST"
        ? error("REQUEST_CONFLICT", 503)
        : undefined,
    );
    render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Hasil permintaan belum pasti/,
    );
    const savedId = JSON.parse(String(posts()[1][1]?.body)).requestId;
    fireEvent.click(
      screen.getByRole("button", { name: "Periksa hasil tersimpan" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Hasil belum ditemukan/,
    );
    expect(screen.getByText(savedId)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Run Optimization" }),
    ).toBeDisabled();
    expect(posts()).toHaveLength(2);
  });

  it("disables execution if the matrix detail disagrees with the selected snapshot", async () => {
    routedFetch((path) =>
      path === matrixPath + "/" + matrixId
        ? json({ ...matrixDetail, benchmarkCaseId: "90001" })
        : undefined,
    );
    render(<OptimizationPanel />);
    fireEvent.change(
      await screen.findByRole("combobox", { name: "Benchmark Case" }),
      { target: { value: caseId } },
    );
    await screen.findByRole("option", { name: new RegExp(matrixId) });
    fireEvent.change(
      screen.getByRole("combobox", { name: "Distance Matrix" }),
      { target: { value: matrixId } },
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /tidak dapat diverifikasi/,
    );
    expect(
      screen.getByRole("button", { name: "Run Optimization" }),
    ).toBeDisabled();
    expect(posts()).toHaveLength(0);
  });

  it("keeps failed metrics absent and displays a null percentage as not applicable", async () => {
    routedFetch((path, method, init) => {
      if (path !== attempts || method !== "POST") return;
      const failed = attempt(JSON.parse(String(init?.body)).requestId);
      return json({
        ...failed,
        status: "failed",
        failureCode: "ALGORITHM_INVALID_ROUTE",
        metrics: null,
        routePoints: [],
      });
    });
    const { unmount } = render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    expect(await screen.findByText(/Optimasi gagal/)).toBeInTheDocument();
    expect(screen.queryByText("Jarak awal NN")).not.toBeInTheDocument();
    unmount();
    sessionStorage.clear();

    routedFetch((path, method, init) => {
      if (path !== attempts || method !== "POST") return;
      const saved = attempt(JSON.parse(String(init?.body)).requestId);
      const metrics = {
        ...saved.metrics!,
        baselineDistanceM: 0,
        hybridDistanceM: 0,
        distanceSavedM: 0,
        improvementPercentage: null,
        twoOptPasses: 1,
        acceptedImprovements: 0,
      };
      return json({
        ...saved,
        metrics,
        routePoints: saved.routePoints.map((point) => ({
          ...point,
          distanceFromPreviousM: point.sequenceNumber === 0 ? null : 0,
        })),
      });
    });
    render(<OptimizationPanel />);
    await selectMatrix();
    fireEvent.click(screen.getByRole("button", { name: "Run Optimization" }));
    expect(await screen.findByText("Tidak berlaku")).toBeInTheDocument();
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });
});
