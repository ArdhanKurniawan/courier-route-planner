import { z } from "zod";
import { assertDepotEnvironment } from "@/config/depot-env";
import { getRoadGeometryConfig, isRoadGeometryAvailable } from "@/config/road-geometry";
import { readFrozenRouteGeometry } from "@/infrastructure/frozen-route-geometry";
import { createJustRoutingRouteCapability } from "@/infrastructure/justrouting-route";
import { assertBenchmarkFreezeOrigin, benchmarkQuery } from "@/lib/http/benchmark-case-api";
import { optimizationResults, runOptimizationRequest } from "@/lib/http/optimization-result-api";
import { privateJson, readJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";
import { createDistanceMatrixQuota } from "@/lib/security/distance-matrix-quota";
import {
  roadGeometryContract,
  roadGeometryRequest,
  roadGraphVersion,
  roadProfile,
  roadProvider,
} from "@/lib/validation/road-geometry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

type Context = { params: Promise<{ id: string; requestId: string }> };
const emptyQuery = z.strictObject({});
const unavailable = (reason: string) => privateJson({ data: { status: "unavailable", reason } });

export function POST(request: Request, context: Context) {
  return runOptimizationRequest(async () => {
    const auth = await requireAdmin();
    assertBenchmarkFreezeOrigin(request, auth.origin);
    emptyQuery.parse(benchmarkQuery(request));
    const config = getRoadGeometryConfig();
    if (!config) return unavailable("DISABLED");
    const { id, requestId } = await context.params;
    const input = roadGeometryRequest.parse(await readJson(request, 512));
    assertDepotEnvironment();

    const { view, snapshot } = await optimizationResults().service.readVerifiedVisualization(id, requestId);
    if (
      !isRoadGeometryAvailable(config, snapshot) ||
      input.benchmarkCaseId !== view.benchmarkCaseId ||
      input.distanceMatrixId !== view.distanceMatrixId ||
      input.inputHash !== view.inputHash ||
      input.matrixHash !== view.matrixHash
    ) return unavailable("NOT_APPROVED");
    if (request.signal.aborted) return unavailable("CANCELLED");
    const quota = createDistanceMatrixQuota({ url: auth.redisUrl, token: auth.redisToken });
    const result = await readFrozenRouteGeometry(
      snapshot,
      view.routes[input.kind],
      createJustRoutingRouteCapability(config, quota, view, input.kind),
      request.signal,
    );
    if (result.status !== "ready") return privateJson({ data: result });
    return privateJson({
      data: {
        ...result,
        provider: roadProvider,
        profile: roadProfile,
        contract: roadGeometryContract,
        generatedAt: new Date().toISOString(),
        matrixDataVersion: roadGraphVersion.safeParse(snapshot.provenance.dataVersion).data ?? null,
      },
    });
  });
}
