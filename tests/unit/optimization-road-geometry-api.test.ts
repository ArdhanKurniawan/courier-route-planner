// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/experiments/[id]/attempts/[requestId]/road-geometry/route";
import { GET } from "@/app/api/experiments/[id]/attempts/[requestId]/visualization/route";
import { HttpError } from "@/lib/http/request-security";

const f = vi.hoisted(() => ({
  admin: vi.fn(), config: vi.fn(), read: vi.fn(), reserve: vi.fn(), cooldown: vi.fn(), route: vi.fn(),
}));
vi.mock("@/lib/security/admin", () => ({ requireAdmin: f.admin }));
vi.mock("@/config/road-geometry", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/config/road-geometry")>(),
  getRoadGeometryConfig: f.config,
}));
vi.mock("@/config/depot-env", () => ({ assertDepotEnvironment: vi.fn() }));
vi.mock("@/lib/http/optimization-result-api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/http/optimization-result-api")>(),
  optimizationResults: () => ({ service: { readVerifiedVisualization: f.read } }),
}));
vi.mock("@/lib/security/distance-matrix-quota", () => ({
  createDistanceMatrixQuota: () => ({ reserve: f.reserve, cooldown: f.cooldown }),
}));

const origin = "https://testing.example.test";
const requestId = "2df2b8b9-9783-4e4c-ae69-e2eede51c064";
const identity = {
  benchmarkCaseId: "180001", distanceMatrixId: "60001",
  inputHash: "662e0a2ae839ecff3e57da4676cbacc7c84f551746cca4f795ed358b7b4b29ba",
  matrixHash: "12c97e1a5115e3b7eefacd1731218089d56ab286d83cc764fdc03c33a02818a7",
};
const nodes = Array.from({ length: 51 }, (_, i) => ({ latitude: -7, longitude: (11000 + i) / 100 }));
const baseline = [...nodes.keys(), 0];
const hybrid = [0, ...baseline.slice(1, -1).reverse(), 0];
const snapshot = {
  endpoint: "https://api.justrouting.tech/", profile: "driving", nodeOrder: nodes,
  snapping: nodes.map((n) => ({ source: n, destination: n })),
  provenance: { actualProvider: "just-routing", dataVersion: null },
};
const view = { ...identity, experimentId: "1", attemptId: "10", requestId, points: nodes, routes: { baseline, hybrid } };

it.each(["enabled", "disabled", "other attempt", "hash mismatch", "unknown provider", "wrong profile", "wrong endpoint", "wrong size", "other origin"])(
  "advertises read-only availability for %s without reserving or dispatching",
  async (state) => {
    if (state === "disabled") f.config.mockReturnValue(null);
    if (state === "other attempt")
      f.config.mockReturnValue({ apiKey: "synthetic", experimentId: "1", requestId: "different-attempt" });
    f.read.mockResolvedValue({
      view: {
        ...view,
        ...(state === "hash mismatch" ? { matrixHash: "a".repeat(64) } : {}),
        ...(state === "wrong size" ? { points: nodes.slice(1) } : {}),
      },
      snapshot: {
        ...snapshot,
        ...(state === "unknown provider" ? { provenance: { actualProvider: null } } : {}),
        ...(state === "wrong profile" ? { profile: "motorcycle" } : {}),
        ...(state === "wrong endpoint" ? { endpoint: "https://other.example/" } : {}),
      },
    });
    const host = state === "other origin" ? "https://other.example" : origin;
    const response = await GET(new Request(host + "/visualization"), {
      params: Promise.resolve({ id: "1", requestId }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.text();
    expect(JSON.parse(body).data.roadGeometryAvailable).toBe(state === "enabled");
    expect(body).not.toContain("synthetic");
    expect(f.reserve).not.toHaveBeenCalled();
    expect(f.route).not.toHaveBeenCalled();
  },
);
function post(kind = "baseline", body = identity, source = origin, id = "1") {
  return POST(new Request(origin + "/api/experiments/1/attempts/" + requestId + "/road-geometry", {
    method: "POST",
    headers: { origin: source, host: "testing.example.test", "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, kind }),
  }), { params: Promise.resolve({ id, requestId }) });
}

function providerResponse(tour: number[], legCount = 51) {
  const geometry = tour.map((i) => [nodes[i].longitude, nodes[i].latitude]);
  return Response.json({
    code: "Ok", data_version: "2026-12-05T15:01:47Z",
    waypoints: geometry.map((location) => ({ location })),
    routes: [{ distance: 42, duration: 9, geometry: { type: "LineString", coordinates: geometry },
      legs: Array.from({ length: legCount }, () => ({})) }],
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  f.admin.mockResolvedValue({ origin, redisUrl: "https://redis.invalid", redisToken: "synthetic" });
  f.config.mockReturnValue({ apiKey: "synthetic", experimentId: "1", requestId });
  f.read.mockResolvedValue({ view, snapshot });
  f.reserve.mockResolvedValue("allowed");
  f.cooldown.mockResolvedValue(true);
  vi.stubGlobal("fetch", f.route);
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["disabled", "DISABLED"], ["different attempt", "NOT_APPROVED"],
  ["wrong hash", "NOT_APPROVED"], ["verified view differs", "NOT_APPROVED"],
])("dispatches nothing for %s", async (reason, expected) => {
  if (reason === "disabled") f.config.mockReturnValue(null);
  if (reason === "verified view differs") f.read.mockResolvedValue({
    snapshot, view: { ...view, matrixHash: "1".repeat(64) },
  });
  const response = await post("baseline",
    reason === "wrong hash" ? { ...identity, inputHash: "1".repeat(64) } : identity,
    origin, reason === "different attempt" ? "2" : "1");
  expect((await response.json()).data).toEqual({ status: "unavailable", reason: expected });
  expect(f.reserve).not.toHaveBeenCalled();
  expect(f.route).not.toHaveBeenCalled();
  if (reason !== "verified view differs") expect(f.read).not.toHaveBeenCalled();
});

it("rejects unauthorized and cross-origin actions before capability lookup", async () => {
  f.admin.mockRejectedValueOnce(new HttpError(401, "UNAUTHORIZED", "Denied"));
  expect((await post()).status).toBe(401);
  expect((await post("baseline", identity, "https://other.example")).status).toBe(403);
  expect(f.config).not.toHaveBeenCalled();
  expect(f.route).not.toHaveBeenCalled();
});

it.each(["baseline", "hybrid"] as const)("sends exactly the stored closed %s tour and excludes Route metrics", async (kind) => {
  const tour = view.routes[kind];
  f.route.mockResolvedValueOnce(providerResponse(tour));
  const response = await post(kind);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const { data } = await response.json();
  expect(data).toMatchObject({ status: "ready", provider: "just-routing", profile: "driving",
    matrixDataVersion: null, routeDataVersion: "2026-12-05T15:01:47Z" });
  expect(data.positions).toEqual(tour.map((i) => [nodes[i].latitude, nodes[i].longitude]));
  expect(data).not.toHaveProperty("distance");
  expect(data).not.toHaveProperty("duration");
  expect(f.reserve).toHaveBeenCalledWith("just-routing", expect.objectContaining({ requests: 40, requestsPerSecond: 2 }), 1, requestId + ":" + kind);
  expect(f.reserve.mock.invocationCallOrder[0]).toBeLessThan(f.route.mock.invocationCallOrder[0]);
  const [url, init] = f.route.mock.calls[0];
  expect(url.pathname).toEqual("/route/v1/driving/" + tour.map((i) => nodes[i].longitude + "," + nodes[i].latitude).join(";"));
  expect(init.redirect).toBe("manual");
});

it.each([
  [429, "RATE_LIMIT"], [400, "WAYPOINT_LIMIT"], [404, "UNREACHABLE"],
  [302, "PROVIDER_UNAVAILABLE"], [200, "INVALID_RESPONSE"],
])("rejects HTTP %i or invalid legs without retry", async (status, reason) => {
  f.route.mockResolvedValueOnce(status === 200 ? providerResponse(baseline, 50) :
    Response.json({ code: status === 400 ? "TooBig" : "NoRoute" },
      { status, headers: status === 429 ? { "retry-after": "2" } : undefined }));
  expect((await (await post()).json()).data).toEqual({ status: "unavailable", reason });
  expect(f.route).toHaveBeenCalledOnce();
  if (status === 429) expect(f.cooldown).toHaveBeenCalledWith("just-routing", 2000);
});

it("does not dispatch when a one-shot permit has already been consumed", async () => {
  f.reserve.mockResolvedValue("limited");
  expect((await (await post()).json()).data.reason).toBe("QUOTA_UNAVAILABLE");
  expect(f.route).not.toHaveBeenCalled();
});
