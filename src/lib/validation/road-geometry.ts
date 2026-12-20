import { z } from "zod";
import { depotId } from "./depot";

export const roadGeometryContract = "road-geometry/v1" as const;
export const maxRoadVertices = 20_000;
export const maxRoadResponseBytes = 1_048_576;
export const maxRoadWaypoints = 52;
export const roadProvider = "just-routing" as const;
export const roadProfile = "driving" as const;
export const routeKind = z.enum(["baseline", "hybrid"]);
export type RoadRouteKind = z.infer<typeof routeKind>;
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const identity = z.strictObject({
  benchmarkCaseId: depotId,
  inputHash: hash,
  distanceMatrixId: depotId,
  matrixHash: hash,
});

export const roadGeometryRequest = identity.extend({ kind: routeKind });
const version = z.string().regex(/^\d{4}-\d{2}-\d{2}(?:T[0-9:.]+Z)?$/u).max(35);
export const roadGraphVersion = version.nullable();
export const roadGeometryResponse = z.strictObject({
  status: z.literal("ready"),
  positions: z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]))
    .min(2).max(maxRoadVertices),
  contract: z.literal(roadGeometryContract),
  provider: z.literal(roadProvider),
  profile: z.literal(roadProfile),
  generatedAt: z.iso.datetime(),
  routeDataVersion: roadGraphVersion,
  matrixDataVersion: roadGraphVersion,
});
export type RoadGeometry = z.infer<typeof roadGeometryResponse>;
