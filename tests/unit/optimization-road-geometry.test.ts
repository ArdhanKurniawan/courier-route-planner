// @vitest-environment node
import { expect, it, vi } from "vitest";
import { getRoadGeometryConfig } from "@/config/road-geometry";
import { createJustRoutingRouteCapability } from "@/infrastructure/justrouting-route";

const production = {
  APP_ENV: "production",
  NODE_ENV: "production",
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_TARGET_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
  DISTANCE_MATRIX_PRODUCTION_ACADEMIC: "1",
  DISTANCE_MATRIX_JUST_ROUTING_API_KEY: "synthetic-key",
  DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS: "11",
  ROAD_GEOMETRY_JUST_ROUTING_VERIFIED: "1",
  DATABASE_URL: "mysql://app:synthetic@production.example.test:4000/courier_route_planner_production",
};

it("allows explicitly enabled academic Production under the existing point cap", () => {
  expect(getRoadGeometryConfig(production)).toEqual({ apiKey: "synthetic-key", maxPoints: 11 });
});

it.each([
  { ROAD_GEOMETRY_JUST_ROUTING_VERIFIED: undefined },
  { DISTANCE_MATRIX_PRODUCTION_ACADEMIC: "0" },
  { VERCEL_TARGET_ENV: "preview" },
  { VERCEL_ENV: "preview" },
  { VERCEL_GIT_COMMIT_REF: "testing" },
  { VERCEL: undefined },
  { NODE_ENV: "development" },
  { DATABASE_URL: production.DATABASE_URL.replace("_production", "_testing") },
  { DISTANCE_MATRIX_JUST_ROUTING_API_KEY: undefined },
  { DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS: undefined },
  { DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS: "52" },
])("fails closed for incompatible Production configuration %o", (override) => {
  expect(getRoadGeometryConfig({ ...production, ...override })).toBeNull();
});

it("requires only the Route flag with existing Testing Preview configuration", () => {
  const env = {
    APP_ENV: "testing",
    NODE_ENV: "production",
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_TARGET_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "testing",
    DISTANCE_MATRIX_JUST_ROUTING_API_KEY: "synthetic-key",
  };
  expect(getRoadGeometryConfig(env)).toBeNull();
  const enabled = { ...env, ROAD_GEOMETRY_JUST_ROUTING_VERIFIED: "1" };
  expect(getRoadGeometryConfig(enabled)).toEqual({ apiKey: "synthetic-key", maxPoints: 51 });
  expect(getRoadGeometryConfig({ ...enabled, ROAD_GEOMETRY_JUST_ROUTING_VERIFIED: "0" })).toBeNull();
  expect(getRoadGeometryConfig({ ...enabled, APP_ENV: "production" })).toBeNull();
  expect(getRoadGeometryConfig({ ...enabled, VERCEL_ENV: "production", VERCEL_TARGET_ENV: "production" })).toBeNull();
  expect(getRoadGeometryConfig({ ...enabled, VERCEL_GIT_COMMIT_REF: "main" })).toBeNull();
  expect(getRoadGeometryConfig({ ...enabled, DISTANCE_MATRIX_JUST_ROUTING_API_KEY: "" })).toBeNull();
});

it("enforces the configured waypoint cap at the transport boundary", async () => {
  const reserve = vi.fn(async () => "allowed" as const);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}"));
  const config = getRoadGeometryConfig(production)!;
  const capability = createJustRoutingRouteCapability(
    config, { reserve, cooldown: vi.fn() },
    { experimentId: "1", requestId: "2df2b8b9-9783-4e4c-ae69-e2eede51c064" },
    "baseline", fetcher,
  );
  expect(capability.maxWaypoints).toBe(12);
  const send = (await capability.reserve())!;
  function url(count: number) {
    const points = Array.from({ length: count }, () => "110,-7").join(";");
    return new URL("https://api.justrouting.tech/route/v1/driving/" + points +
      "?alternatives=false&steps=false&geometries=geojson&overview=full&generate_hints=false");
  }
  await expect(send(url(13), { method: "GET" })).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
  await expect(send(url(12), { method: "GET" })).resolves.toBeInstanceOf(Response);
  expect(fetcher).toHaveBeenCalledOnce();
});

it("reserves once before fetching the fixed Route origin and bounds its response", async () => {
  const reserve = vi.fn(async () => "allowed" as const);
  const cooldown = vi.fn(async () => true);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response("{}", { headers: { "content-length": "1048577" } }),
  );
  const capability = createJustRoutingRouteCapability(
    { apiKey: "synthetic-key", maxPoints: 51 },
    { reserve, cooldown },
    { experimentId: "1", requestId: "2df2b8b9-9783-4e4c-ae69-e2eede51c064" },
    "baseline",
    fetcher,
  );
  const send = await capability.reserve();
  expect(reserve).toHaveBeenCalledOnce();
  expect(fetcher).not.toHaveBeenCalled();
  await expect(send!(new URL("https://api.justrouting.tech/table/v1/driving/1,2"), { method: "GET" })).rejects.toThrow();
  const path = Array.from({ length: 52 }, () => "110,-7").join(";");
  const options = "?alternatives=false&steps=false&geometries=geojson&overview=full&generate_hints=false";
  await expect(send!(new URL("https://api.justrouting.tech/route/v1/driving/" + path + options), { method: "GET" })).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(expect.any(URL), expect.objectContaining({
    redirect: "manual",
    headers: expect.any(Headers),
  }));
  expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("Authorization")).toBe("Bearer synthetic-key");
});
