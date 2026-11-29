import { z } from "zod";
import {
  assertBenchmarkFreezeOrigin,
  benchmarkQuery,
} from "@/lib/http/benchmark-case-api";
import {
  optimizationResults,
  runOptimizationRequest,
} from "@/lib/http/optimization-result-api";
import { privateJson, readJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";
import { matrixRequestId } from "@/lib/validation/distance-matrix";
import { experimentCreateRequest } from "@/lib/validation/optimization-result";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const recoveryQuery = z.strictObject({ requestId: matrixRequestId });

export function GET(request: Request) {
  return runOptimizationRequest(async () => {
    await requireAdmin();
    const { requestId } = recoveryQuery.parse(benchmarkQuery(request));
    return privateJson({
      data: await optimizationResults().service.recoverExperiment(requestId),
    });
  });
}

export function POST(request: Request) {
  return runOptimizationRequest(async () => {
    const { origin } = await requireAdmin();
    assertBenchmarkFreezeOrigin(request, origin);
    const input = experimentCreateRequest.parse(await readJson(request, 4096));
    return privateJson(
      { data: await optimizationResults().service.createExperiment(input) },
      201,
    );
  });
}
