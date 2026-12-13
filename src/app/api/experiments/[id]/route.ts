import { z } from "zod";
import { benchmarkQuery } from "@/lib/http/benchmark-case-api";
import {
  optimizationResults,
  runOptimizationRequest,
} from "@/lib/http/optimization-result-api";
import { HttpError, privateJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";
import { depotId } from "@/lib/validation/depot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const emptyQuery = z.strictObject({});
type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, context: Context) {
  return runOptimizationRequest(async () => {
    await requireAdmin();
    const id = depotId.parse((await context.params).id);
    emptyQuery.parse(benchmarkQuery(request));
    const experiment =
      await optimizationResults().repository.findExperiment(id);
    if (!experiment)
      throw new HttpError(404, "EXPERIMENT_NOT_FOUND", "Experiment not found.");
    return privateJson({ data: experiment });
  });
}
