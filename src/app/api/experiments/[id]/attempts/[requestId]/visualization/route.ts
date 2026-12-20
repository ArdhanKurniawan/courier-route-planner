import { z } from "zod";
import { getRoadGeometryConfig, isRoadGeometryAvailable } from "@/config/road-geometry";
import { benchmarkQuery } from "@/lib/http/benchmark-case-api";
import {
  optimizationResults,
  runOptimizationRequest,
} from "@/lib/http/optimization-result-api";
import { privateJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; requestId: string }> };
const emptyQuery = z.strictObject({});

export function GET(request: Request, context: Context) {
  return runOptimizationRequest(async () => {
    const auth = await requireAdmin();
    emptyQuery.parse(benchmarkQuery(request));
    const { id, requestId } = await context.params;
    const { view, snapshot } = await optimizationResults().service.readVerifiedVisualization(id, requestId);
    return privateJson({
      data: {
        ...view,
        roadGeometryAvailable: new URL(request.url).origin === auth.origin &&
          isRoadGeometryAvailable(getRoadGeometryConfig(), view, snapshot),
      },
    });
  });
}
