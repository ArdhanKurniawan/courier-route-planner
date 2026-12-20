import "server-only";

import { z } from "zod";
import { depotId } from "@/lib/validation/depot";

const config = z.strictObject({
  apiKey: z.string().regex(/^[\x21-\x7e]{1,512}$/u),
  experimentId: depotId,
  requestId: z.uuid(),
});

export type RoadGeometryConfig = z.infer<typeof config>;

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
