import "server-only";

import type { RoadGeometryConfig } from "@/config/road-geometry";
import { justRoutingQuota } from "@/config/distance-matrix-osrm";
import { matrixProviderEndpoints } from "@/domain/distance-matrix";
import type { createDistanceMatrixQuota } from "@/lib/security/distance-matrix-quota";
import {
  maxRoadResponseBytes,
  roadProfile,
  roadProvider,
  type RoadRouteKind,
} from "@/lib/validation/road-geometry";
import { OsrmError } from "./osrm-client";

const origin = new URL(matrixProviderEndpoints[roadProvider]).origin;
const path = "/route/v1/driving/";
const maxUrlBytes = 4_096;
const coordinate = /^-?\d{1,3}(?:\.\d+)?$/u;
const expectedOptions = {
  alternatives: "false",
  steps: "false",
  geometries: "geojson",
  overview: "full",
  generate_hints: "false",
};

async function boundedBody(response: Response, signal?: AbortSignal | null) {
  const declared = response.headers.get("content-length");
  if (!response.body || (declared !== null && Number(declared) > maxRoadResponseBytes)) {
    void response.body?.cancel().catch(() => {});
    throw new OsrmError("INVALID_RESPONSE", "route");
  }
  const reader = response.body.getReader();
  let length = 0;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  try {
    for (;;) {
      signal?.throwIfAborted();
      const item = await reader.read();
      if (item.done) break;
      length += item.value.byteLength;
      if (length > maxRoadResponseBytes)
        throw new OsrmError("INVALID_RESPONSE", "route");
      chunks.push(new Uint8Array(item.value));
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  return new Response(new Blob(chunks), {
    status: response.status,
    headers: response.headers,
  });
}

export function createJustRoutingRouteCapability(
  config: RoadGeometryConfig,
  quota: Pick<ReturnType<typeof createDistanceMatrixQuota>, "reserve" | "cooldown">,
  attempt: { experimentId: string; requestId: string },
  kind: RoadRouteKind,
  fetcher: typeof fetch = fetch,
) {
  const maxWaypoints = config.maxPoints + 1;
  return {
    provider: roadProvider,
    profile: roadProfile,
    maxWaypoints,
    timeoutMs: 8_000,
    async reserve(signal?: AbortSignal): Promise<typeof fetch | null> {
      if (signal?.aborted || await quota.reserve(
        roadProvider, justRoutingQuota, 1, `${attempt.experimentId}:${attempt.requestId}:${kind}`,
      ) !== "allowed" || signal?.aborted) return null;
      let used = false;
      return async (input, init) => {
        if (
          used || !(input instanceof URL) || input.origin !== origin ||
          !input.pathname.startsWith(path) || input.username || input.password ||
          input.hash || input.href.length > maxUrlBytes || init?.method !== "GET"
        ) throw new OsrmError("INVALID_INPUT", "route");
        const points = input.pathname.slice(path.length).split(";");
        if (points.length < 3 || points.length > maxWaypoints ||
          points[0] !== points.at(-1) || !points.every((point) => {
            const [lon, lat, extra] = point.split(",");
            return extra === undefined && coordinate.test(lon) && coordinate.test(lat) &&
              Math.abs(Number(lon)) <= 180 && Math.abs(Number(lat)) <= 90;
          }) ||
          [...input.searchParams].length !== Object.keys(expectedOptions).length ||
          !Object.entries(expectedOptions).every(([name, value]) => input.searchParams.get(name) === value))
          throw new OsrmError("INVALID_INPUT", "route");
        init.signal?.throwIfAborted();
        used = true;
        const headers = new Headers(init.headers);
        headers.set("Authorization", "Bearer " + config.apiKey);
        const response = await fetcher(input, { ...init, headers, redirect: "manual" });
        if (response.status === 429) {
          const retryAfter = response.headers.get("retry-after");
          const ms = retryAfter && /^\d+$/u.test(retryAfter)
            ? Number(retryAfter) * 1_000
            : retryAfter ? Date.parse(retryAfter) - Date.now() : NaN;
          void response.body?.cancel().catch(() => {});
          await quota.cooldown(roadProvider, Number.isSafeInteger(ms) && ms > 0 ? ms : 60_000);
          throw new OsrmError("HTTP_ERROR", "route", 429);
        }
        if (response.status >= 300 && response.status < 400) {
          void response.body?.cancel().catch(() => {});
          throw new OsrmError("HTTP_ERROR", "route", response.status);
        }
        return boundedBody(response, init.signal);
      };
    },
  };
}
