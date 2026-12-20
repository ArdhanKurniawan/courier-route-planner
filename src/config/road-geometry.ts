import "server-only";

import { z } from "zod";
import { assertDepotEnvironment } from "@/config/depot-env";
import { DatabaseConfigError } from "@/config/db-env";
import { matrixProviderEndpoints, type DistanceMatrixSnapshot } from "@/domain/distance-matrix";
import { maxRoadWaypoints, roadProfile, roadProvider } from "@/lib/validation/road-geometry";

const config = z.strictObject({
  apiKey: z.string().regex(/^[\x21-\x7e]{1,512}$/u),
  maxPoints: z.number().int().min(2).max(maxRoadWaypoints - 1),
});

export type RoadGeometryConfig = z.infer<typeof config>;

export function isRoadGeometryAvailable(
  config: RoadGeometryConfig | null,
  snapshot: DistanceMatrixSnapshot,
) {
  return config !== null &&
    snapshot.nodeOrder.length >= 2 &&
    snapshot.nodeOrder.length <= config.maxPoints &&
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
    env.NODE_ENV !== "production" || env.VERCEL !== "1"
  ) return null;
  const testing = env.APP_ENV === "testing" && env.VERCEL_ENV === "preview" &&
    env.VERCEL_TARGET_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "testing";
  const academicProduction = env.DISTANCE_MATRIX_PRODUCTION_ACADEMIC === "1" &&
    env.APP_ENV === "production" && env.VERCEL_ENV === "production" &&
    env.VERCEL_TARGET_ENV === "production" && env.VERCEL_GIT_COMMIT_REF === "main";
  if (!testing && !academicProduction) return null;

  const productionLimit = env.DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS ?? "";
  if (academicProduction) {
    if (!/^[1-9]\d?$/u.test(productionLimit)) return null;
    try {
      assertDepotEnvironment(env);
    } catch (error) {
      if (error instanceof DatabaseConfigError) return null;
      throw error;
    }
  }
  const parsed = config.safeParse({
    apiKey: env.DISTANCE_MATRIX_JUST_ROUTING_API_KEY,
    maxPoints: academicProduction ? Number(productionLimit) : maxRoadWaypoints - 1,
  });
  return parsed.success ? parsed.data : null;
}
