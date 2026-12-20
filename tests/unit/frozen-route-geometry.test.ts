// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readFrozenRouteGeometry } from "@/infrastructure/frozen-route-geometry";
import {
  baseline,
  frozenOptimizationFixture,
  hybrid,
} from "../fixtures/frozen-optimization";

const { matrix } = frozenOptimizationFixture();
const network = vi.fn(() => {
  throw new Error("No default network allowed.");
});
const fetcher = vi.fn<typeof fetch>();
const reserve = vi.fn(async () => fetcher);
const capability = {
  provider: "just-routing" as const,
  profile: "driving",
  maxWaypoints: 5,
  timeoutMs: 100,
  reserve,
};

function successfulResponse(route: number[], snapshot = matrix) {
  const path = route.map((index) => {
    const point = snapshot.snapping[index].source;
    return [point.longitude, point.latitude];
  });
  return {
    code: "Ok",
    waypoints: path.map((location) => ({ location })),
    routes: [
      {
        distance: 777,
        geometry: { type: "LineString", coordinates: path },
        legs: path.slice(1).map(() => ({})),
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", network);
});

it("sends original coordinates and validates and converts the recorded snapped response", async () => {
  const snapshot = frozenOptimizationFixture({ shiftedSnap: true }).matrix;
  fetcher.mockResolvedValueOnce(
    Response.json(successfulResponse(hybrid, snapshot)),
  );
  const result = await readFrozenRouteGeometry(snapshot, hybrid, capability);
  expect(new URL(String(fetcher.mock.calls[0][0])).pathname).toContain(
    "110,-7;",
  );
  expect(result).toMatchObject({
    status: "ready",
    positions: [
      [
        snapshot.snapping[0].source.latitude,
        snapshot.snapping[0].source.longitude,
      ],
      ...hybrid
        .slice(1)
        .map((node) => [
          snapshot.snapping[node].source.latitude,
          snapshot.snapping[node].source.longitude,
        ]),
    ],
  });
});
afterEach(() => {
  expect(network).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it.each([baseline, hybrid].map((tour) => ({ tour })))(
  "uses the persisted exact closed tour via Route only",
  async ({ tour }) => {
    fetcher.mockResolvedValueOnce(Response.json(successfulResponse(tour)));
    const result = await readFrozenRouteGeometry(matrix, tour, capability);
    expect(reserve).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledOnce();
    const [rawUrl, init] = fetcher.mock.calls[0];
    const url = new URL(String(rawUrl));
    const ordered = tour.map((index) => matrix.nodeOrder[index]);
    expect(url.origin).toBe("https://api.justrouting.tech");
    expect(url.pathname).toBe(
      "/route/v1/driving/" +
        ordered
          .map(({ latitude, longitude }) => longitude + "," + latitude)
          .join(";"),
    );
    expect(url.searchParams.get("geometries")).toBe("geojson");
    expect(init).toMatchObject({
      method: "GET",
      redirect: "error",
      cache: "no-store",
    });
    expect(result).toEqual({
      status: "ready",
      routeDataVersion: null,
      positions: ordered.map(({ latitude, longitude }) => [
        latitude,
        longitude,
      ]),
    });
  },
);

it("denies default access, legacy provenance, mismatched providers and profiles without reserving quota", async () => {
  expect(await readFrozenRouteGeometry(matrix, hybrid)).toEqual({
    status: "unavailable",
    reason: "DISABLED",
  });
  const legacy = frozenOptimizationFixture({ legacy: true }).matrix;
  expect(await readFrozenRouteGeometry(legacy, hybrid, capability)).toEqual({
    status: "unavailable",
    reason: "PROVENANCE_UNAVAILABLE",
  });
  for (const access of [
    { ...capability, provider: "osrm-plus" as const },
    { ...capability, profile: "cycling" },
  ]) {
    expect(await readFrozenRouteGeometry(matrix, hybrid, access)).toEqual({
      status: "unavailable",
      reason: "CAPABILITY_MISMATCH",
    });
  }
  expect(
    await readFrozenRouteGeometry(
      { ...matrix, endpoint: "https://untrusted.example.test/" },
      hybrid,
      capability,
    ),
  ).toEqual({ status: "unavailable", reason: "PROVENANCE_UNAVAILABLE" });
  expect(reserve).not.toHaveBeenCalled();
  expect(fetcher).not.toHaveBeenCalled();
});

it("checks the waypoint limit including the repeated depot and rejects malformed sequences", async () => {
  expect(
    await readFrozenRouteGeometry(matrix, hybrid, {
      ...capability,
      maxWaypoints: 4,
    }),
  ).toEqual({ status: "unavailable", reason: "WAYPOINT_LIMIT" });
  expect(
    await readFrozenRouteGeometry(matrix, [0, 3, 3, 1, 0], capability),
  ).toEqual({ status: "unavailable", reason: "INVALID_TOUR" });
  expect(reserve).not.toHaveBeenCalled();
  expect(fetcher).not.toHaveBeenCalled();
});

it("fails closed when no reserved transport is available", async () => {
  const result = await readFrozenRouteGeometry(matrix, hybrid, {
    ...capability,
    reserve: vi.fn(async () => null),
  });
  expect(result).toEqual({
    status: "unavailable",
    reason: "QUOTA_UNAVAILABLE",
  });
  expect(fetcher).not.toHaveBeenCalled();
});

it.each(["coordinates", "waypoint order", "leg count"])(
  "rejects bad %s without fallback or retry",
  async (variant) => {
    const response = successfulResponse(hybrid);
    if (variant === "coordinates")
      response.routes[0].geometry.coordinates[1] = [190, 97];
    if (variant === "waypoint order")
      [response.waypoints[1], response.waypoints[2]] = [
        response.waypoints[2],
        response.waypoints[1],
      ];
    if (variant === "leg count") response.routes[0].legs.pop();
    fetcher.mockResolvedValueOnce(Response.json(response));
    expect(await readFrozenRouteGeometry(matrix, hybrid, capability)).toEqual({
      status: "unavailable",
      reason: "INVALID_RESPONSE",
    });
    expect(fetcher).toHaveBeenCalledOnce();
  },
);

it("returns a sanitized timeout without retrying", async () => {
  fetcher.mockImplementationOnce(
    (_, init) =>
      new Promise((_, reject) =>
        init?.signal?.addEventListener(
          "abort",
          () => reject(new Error("transport details")),
          { once: true },
        ),
      ),
  );
  expect(
    await readFrozenRouteGeometry(matrix, hybrid, {
      ...capability,
      timeoutMs: 5,
    }),
  ).toEqual({ status: "unavailable", reason: "TIMEOUT" });
  expect(fetcher).toHaveBeenCalledOnce();
});
