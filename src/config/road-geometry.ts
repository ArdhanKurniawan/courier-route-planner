import "server-only";

import { z } from "zod";
import { matrixProviderEndpoints, type DistanceMatrixSnapshot } from "@/domain/distance-matrix";
import { depotId } from "@/lib/validation/depot";
import type { OptimizationVisualization } from "@/lib/validation/optimization-visualization";
import { isRoadGeometryCandidate, roadProfile, roadProvider, roadWaypoints } from "@/lib/validation/road-geometry";

const config = z.strictObject({
  apiKey: z.string().regex(/^[\x21-\x7e]{1,512}$/u),
  experimentId: depotId,
  requestId: z.uuid(),
});

export type RoadGeometryConfig = z.infer<typeof config>;

export function isRoadGeometryAvailable(
  config: RoadGeometryConfig | null,
  view: OptimizationVisualization,
  snapshot: DistanceMatrixSnapshot,
) {
  return config !== null &&
    config.experimentId === view.experimentId &&
    config.requestId === view.requestId &&
    isRoadGeometryCandidate(view) &&
    view.points.length === roadWaypoints - 1 &&
    snapshot.provenance.actualProvider === roadProvider &&
    snapshot.profile === roadProfile &&
    snapshot.endpoint === matrixProviderEndpoints[roadProvider];
}

export function getRoadGeometryConfig(
  env: Record<string, string | undefined> = process.env,
): RoadGeometryConfig | null {
  // Route verification is independent of both Table and basemap approval.
  if (
    env.ROAD_GEOMETRY_JUST_ROUTING_VERIFIED !== "1" ||
    env.APP_ENV !== "testing" || env.NODE_ENV !== "production" ||
    env.VERCEL !== "1" || env.VERCEL_ENV !== "preview" ||
    env.VERCEL_TARGET_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "testing"
  ) return null;
  const parsed = config.safeParse({
    apiKey: env.DISTANCE_MATRIX_JUST_ROUTING_API_KEY,
    experimentId: env.ROAD_GEOMETRY_EXPERIMENT_ID,
    requestId: env.ROAD_GEOMETRY_ATTEMPT_REQUEST_ID,
  });
  return parsed.success ? parsed.data : null;
}
