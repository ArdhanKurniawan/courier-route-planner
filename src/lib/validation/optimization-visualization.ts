import { z } from "zod";
import { academicBounds } from "@/domain/academic-basemap";
import { validateClosedTour } from "@/domain/route-validator";
import { depotId } from "./depot";

const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const point = z.strictObject({
  id: depotId,
  index: z.number().int().nonnegative(),
  kind: z.enum(["depot", "order"]),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const sequence = z.array(z.number().int().nonnegative()).min(3).max(52);

export const optimizationVisualization = z
  .strictObject({
    experimentId: depotId,
    attemptId: depotId,
    requestId: z.uuid(),
    benchmarkCaseId: depotId,
    distanceMatrixId: depotId,
    inputHash: hash,
    matrixHash: hash,
    points: z.array(point).min(2).max(51),
    routes: z.strictObject({ baseline: sequence, hybrid: sequence }),
    geometryUnavailable: z.enum(["DISABLED", "PROVENANCE_UNAVAILABLE"]),
    roadGeometryAvailable: z.unknown().optional().transform((value) => value === true),
    academicBasemap: academicBounds.optional(),
    basemap: z.strictObject({ version: z.number().int().positive().safe(), eligible: z.boolean() }).optional(),
  })
  .refine(({ points, routes }) => {
    if (
      points.some(
        ({ index, kind }, i) =>
          index !== i || kind !== (i === 0 ? "depot" : "order"),
      ) ||
      new Set(points.slice(1).map(({ id }) => id)).size !== points.length - 1
    )
      return false;
    try {
      validateClosedTour(routes.baseline, points.length);
      validateClosedTour(routes.hybrid, points.length);
      return true;
    } catch {
      return false;
    }
  });

export type OptimizationVisualization = z.output<
  typeof optimizationVisualization
>;
