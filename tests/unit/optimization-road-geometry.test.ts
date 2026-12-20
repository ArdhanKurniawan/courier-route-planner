// @vitest-environment node
import { expect, it, vi } from "vitest";
import { getRoadGeometryConfig } from "@/config/road-geometry";
import { createJustRoutingRouteCapability } from "@/infrastructure/justrouting-route";

it("requires explicit Route verification and an exact Testing attempt binding", () => {
  const env = {
    APP_ENV: "testing",
    NODE_ENV: "production",
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_TARGET_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "testing",
    DISTANCE_MATRIX_JUST_ROUTING_API_KEY: "synthetic-key",
    ROAD_GEOMETRY_EXPERIMENT_ID: "1",
    ROAD_GEOMETRY_ATTEMPT_REQUEST_ID: "2df2b8b9-9783-4e4c-ae69-e2eede51c064",
  };
  expect(getRoadGeometryConfig(env)).toBeNull();
  const enabled = { ...env, ROAD_GEOMETRY_JUST_ROUTING_VERIFIED: "1" };
  expect(getRoadGeometryConfig(enabled)).toMatchObject({
    experimentId: "1",
    requestId: env.ROAD_GEOMETRY_ATTEMPT_REQUEST_ID,
  });
  expect(getRoadGeometryConfig({ ...enabled, APP_ENV: "production" })).toBeNull();
  expect(getRoadGeometryConfig({ ...enabled, ROAD_GEOMETRY_EXPERIMENT_ID: "" })).toBeNull();
});

it("reserves once before fetching the fixed Route origin and bounds its response", async () => {
  const reserve = vi.fn(async () => "allowed" as const);
  const cooldown = vi.fn(async () => true);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response("{}", { headers: { "content-length": "1048577" } }),
  );
  const capability = createJustRoutingRouteCapability(
    { apiKey: "synthetic-key", experimentId: "1", requestId: "2df2b8b9-9783-4e4c-ae69-e2eede51c064" },
    { reserve, cooldown },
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
