import { z } from "zod";
import { getRoadGeometryConfig, isRoadGeometryAvailable } from "@/config/road-geometry";
import { configuredBasemapPermit } from "@/config/osm-basemap";
import { benchmarkQuery } from "@/lib/http/benchmark-case-api";
import {
  optimizationResults,
  runOptimizationRequest,
} from "@/lib/http/optimization-result-api";
import { HttpError, privateJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; requestId: string }> };
const visualizationQuery = z.strictObject({ basemap: z.literal("permit").optional() });

export function GET(request: Request, context: Context) {
  return runOptimizationRequest(async () => {
    const auth = await requireAdmin();
    const query = visualizationQuery.parse(benchmarkQuery(request));
    const caller = request.headers.get("Origin");
    const fetchSite = request.headers.get("Sec-Fetch-Site");
    const matchesOrigin = new URL(request.url).origin === auth.origin;
    const sameOrigin = matchesOrigin && (caller === null || caller === auth.origin) &&
      (fetchSite === null || fetchSite === "same-origin");
    if (query.basemap && !sameOrigin) throw new HttpError(403, "FORBIDDEN", "Request origin denied.");
    const { id, requestId } = await context.params;
    const { view, snapshot } = await optimizationResults().service.readVerifiedVisualization(id, requestId);
    const permit = sameOrigin ? configuredBasemapPermit({
      environment: auth.environment, origin: auth.origin, benchmarkCaseId: view.benchmarkCaseId,
      inputHash: view.inputHash, distanceMatrixId: view.distanceMatrixId, matrixHash: view.matrixHash,
    }, Date.now()) : null;
    if (query.basemap) return privateJson({ data: { version: permit?.version ?? 0, permit } });
    return privateJson({
      data: {
        ...view,
        ...(permit ? { basemap: { eligible: true, version: permit.version } } : {}),
        roadGeometryAvailable: matchesOrigin &&
          isRoadGeometryAvailable(getRoadGeometryConfig(), snapshot),
      },
    });
  });
}
