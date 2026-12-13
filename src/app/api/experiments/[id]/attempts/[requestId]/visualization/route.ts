import { z } from "zod";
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
    await requireAdmin();
    emptyQuery.parse(benchmarkQuery(request));
    const { id, requestId } = await context.params;
    return privateJson({
      data: await optimizationResults().service.readVisualization(
        id,
        requestId,
      ),
    });
  });
}
