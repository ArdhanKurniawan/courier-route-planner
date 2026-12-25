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
  benchmarkCaseId: "21", distanceMatrixId: "22",
  inputHash: "a".repeat(64),
  matrixHash: "b".repeat(64),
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

it.each(["enabled", "disabled", "unknown provider", "unsupported provider", "wrong profile", "wrong endpoint", "oversized", "other origin"])(
  "advertises read-only availability for %s without reserving or dispatching",
  async (state) => {
    if (state === "disabled") f.config.mockReturnValue(null);
    f.read.mockResolvedValue({
      view,
      snapshot: {
        ...snapshot,
        ...(state === "unknown provider" ? { provenance: { actualProvider: null } } : {}),
        ...(state === "unsupported provider" ? { provenance: { actualProvider: "osrm-plus" } } : {}),
        ...(state === "oversized" ? { nodeOrder: [...nodes, nodes[0]] } : {}),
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
  f.admin.mockResolvedValue({ origin, environment: "testing", redisUrl: "https://redis.invalid", redisToken: "synthetic" });
  f.config.mockReturnValue({ apiKey: "synthetic", maxPoints: 51 });
  f.read.mockResolvedValue({ view, snapshot });
  f.reserve.mockResolvedValue("allowed");
  f.cooldown.mockResolvedValue(true);
  vi.stubGlobal("fetch", f.route);
});

const basemapEntry = {
  ...identity, environment: "testing", origin, classification: "synthetic",
  evidenceRef: "private-fixture-evidence", ownerApprovalRef: "private-owner-decision",
  reviewedAllPoints: true, reviewedRouteContext: true, expiresAtMs: 120_000,
  policyVersion: 1, version: 1, status: "approved",
};

it.each([
  ["approved", basemapEntry, true],
  ["missing", undefined, false],
  ["malformed", "{", false],
  ["sensitive", { ...basemapEntry, classification: "sensitive" }, false],
  ["other origin", { ...basemapEntry, origin: "https://other.example" }, false],
  ["other environment", { ...basemapEntry, environment: "production" }, false],
  ["other case", { ...basemapEntry, benchmarkCaseId: "91" }, false],
  ["other matrix", { ...basemapEntry, distanceMatrixId: "91" }, false],
  ["other input hash", { ...basemapEntry, inputHash: "d".repeat(64) }, false],
  ["other matrix hash", { ...basemapEntry, matrixHash: "d".repeat(64) }, false],
  ["expired", { ...basemapEntry, expiresAtMs: 59_999 }, false],
  ["duplicate", [basemapEntry, basemapEntry], false],
] as const)("makes basemap capability and permit fail closed for %s", async (_label, entry, allowed) => {
  vi.spyOn(Date, "now").mockReturnValue(60_000);
  vi.stubEnv("OSM_BASEMAP_APPROVALS", typeof entry === "string" ? entry :
    entry === undefined ? undefined : JSON.stringify(Array.isArray(entry) ? entry : [entry]));
  try {
    f.read.mockResolvedValue({ view, snapshot });
    const context = { params: Promise.resolve({ id: "1", requestId }) };
    const readback = await GET(new Request(origin + "/visualization"), context);
    const issued = await GET(new Request(origin + "/visualization?basemap=permit"), context);
    expect((await readback.json()).data.basemap).toEqual(allowed ? { eligible: true, version: 1 } : undefined);
    const body = await issued.text();
    expect(JSON.parse(body)).toEqual({ data: {
      version: allowed ? 1 : 0, permit: allowed ? { ttlMs: 60_000, version: 1 } : null,
    } });
    expect(body).not.toContain("private-");
    expect(issued.headers.get("cache-control")).toBe("private, no-store");
    expect(f.reserve).not.toHaveBeenCalled();
    expect(f.route).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  }
});

it("requires an authorized same-origin caller before resolving a permit", async () => {
  const context = { params: Promise.resolve({ id: "1", requestId }) };
  const url = origin + "/visualization?basemap=permit";
  f.admin.mockRejectedValueOnce(new HttpError(401, "UNAUTHORIZED", "Authentication required."));
  expect((await GET(new Request(url), context)).status).toBe(401);
  expect((await GET(new Request(url, { headers: { Origin: "https://other.example" } }), context)).status).toBe(403);
  expect((await GET(new Request(url, { headers: { "Sec-Fetch-Site": "same-site" } }), context)).status).toBe(403);
  expect(f.read).not.toHaveBeenCalled();
});

it("preserves the JR51 tuple with explicit configuration and caps the permit at its expiry", async () => {
  const jr51 = {
    benchmarkCaseId: "180001", distanceMatrixId: "60001",
    inputHash: "662e0a2ae839ecff3e57da4676cbacc7c84f551746cca4f795ed358b7b4b29ba",
    matrixHash: "12c97e1a5115e3b7eefacd1731218089d56ab286d83cc764fdc03c33a02818a7",
  };
  vi.spyOn(Date, "now").mockReturnValue(60_000);
  vi.stubEnv("OSM_BASEMAP_APPROVALS", JSON.stringify([{
    ...basemapEntry, ...jr51, classification: "public-road-reference", expiresAtMs: 61_000,
  }]));
  try {
    f.read.mockResolvedValue({ view: { ...view, ...jr51 }, snapshot });
    const response = await GET(new Request(origin + "/visualization?basemap=permit"), {
      params: Promise.resolve({ id: "1", requestId }),
    });
    expect(await response.json()).toEqual({ data: { version: 1, permit: { ttlMs: 1_000, version: 1 } } });
  } finally {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  }
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["disabled", "DISABLED"], ["unsupported provider", "NOT_APPROVED"],
  ["wrong hash", "NOT_APPROVED"], ["verified view differs", "NOT_APPROVED"],
])("dispatches nothing for %s", async (reason, expected) => {
  if (reason === "disabled") f.config.mockReturnValue(null);
  if (reason === "unsupported provider") f.read.mockResolvedValue({
    view, snapshot: { ...snapshot, provenance: { actualProvider: "osrm-plus" } },
  });
  if (reason === "verified view differs") f.read.mockResolvedValue({
    snapshot, view: { ...view, matrixHash: "1".repeat(64) },
  });
  const response = await post("baseline",
    reason === "wrong hash" ? { ...identity, inputHash: "1".repeat(64) } : identity,
    origin);
  expect((await response.json()).data).toEqual({ status: "unavailable", reason: expected });
  expect(f.reserve).not.toHaveBeenCalled();
  expect(f.route).not.toHaveBeenCalled();
  if (reason === "disabled") expect(f.read).not.toHaveBeenCalled();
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
  expect(f.reserve).toHaveBeenCalledWith("just-routing", expect.objectContaining({ requests: 40, requestsPerSecond: 2 }), 1, "1:" + requestId + ":" + kind);
  expect(f.reserve.mock.invocationCallOrder[0]).toBeLessThan(f.route.mock.invocationCallOrder[0]);
  const [url, init] = f.route.mock.calls[0];
  expect(url.pathname).toEqual("/route/v1/driving/" + tour.map((i) => nodes[i].longitude + "," + nodes[i].latitude).join(";"));
  expect(init.redirect).toBe("manual");
});

it("dispatches a different verified experiment's shorter closed tour", async () => {
  const shorter = nodes.slice(0, 3);
  const tour = [0, 2, 1, 0];
  f.read.mockResolvedValue({
    view: { ...view, experimentId: "2", points: shorter, routes: { baseline: tour, hybrid: tour } },
    snapshot: { ...snapshot, nodeOrder: shorter, snapping: snapshot.snapping.slice(0, 3) },
  });
  f.route.mockResolvedValueOnce(providerResponse(tour, 3));
  expect((await (await post("baseline", identity, origin, "2")).json()).data.status).toBe("ready");
  expect(f.read).toHaveBeenCalledWith("2", requestId);
  expect(f.reserve).toHaveBeenCalledWith("just-routing", expect.any(Object), 1, "2:" + requestId + ":baseline");
  expect(f.route).toHaveBeenCalledOnce();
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

it.each(["eligible", "off", "legacy", "other origin"] as const)(
  "limits automatic academic tiles to the verified origin and evidence (%s)",
  async (state) => {
    const bounds = { south: -8, west: 109, north: -6, east: 111 };
    const points = [
      { kind: "depot", latitude: -7, longitude: 110 },
      { kind: "order", latitude: -7.5, longitude: 110.5 },
    ];
    vi.stubEnv("OSM_ACADEMIC_BASEMAP", state === "off" ? "0" : "1");
    vi.stubEnv("OSM_ACADEMIC_SOURCES", JSON.stringify([{ version: "fixture-1", bounds, points }]));
    try {
      f.read.mockResolvedValue({ view, snapshot, benchmark: {
        inputHash: identity.inputHash,
        nodes: points.map((point) => ({ ...point, address: null })),
        provenance: state === "legacy" ? {} : {
          academicBasemap: { version: "fixture-1", bounds, inputHash: identity.inputHash },
        },
      } });
      const url = state === "other origin" ? "https://other.example" : origin;
      const response = await GET(new Request(url + "/visualization"), {
        params: Promise.resolve({ id: "1", requestId }),
      });
      expect((await response.json()).data.academicBasemap).toEqual(state === "eligible" ? bounds : undefined);
      expect(f.route).not.toHaveBeenCalled();
      expect(f.reserve).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  },
);
