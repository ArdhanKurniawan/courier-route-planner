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
import { depotId } from "@/lib/validation/depot";
import { matrixRequestId } from "@/lib/validation/distance-matrix";
import {
  attemptOrdinal,
  experimentAttemptRequest,
} from "@/lib/validation/optimization-result";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Context = { params: Promise<{ id: string }> };
const attemptBody = experimentAttemptRequest.omit({ experimentId: true });
const ordinalQuery = z
  .string()
  .regex(/^[1-9]\d{0,9}$/u)
  .transform(Number)
  .pipe(attemptOrdinal);
const attemptQuery = z.union([
  z.strictObject({ requestId: matrixRequestId }),
  z.strictObject({ runNumber: ordinalQuery, attemptNumber: ordinalQuery }),
]);

export function GET(request: Request, context: Context) {
  return runOptimizationRequest(async () => {
    await requireAdmin();
    const id = depotId.parse((await context.params).id);
    const query = attemptQuery.parse(benchmarkQuery(request));
    const { service, repository } = optimizationResults();
    const data =
      "requestId" in query
        ? await service.recoverAttempt(id, query.requestId)
        : await repository.findAttemptBySlot(
            id,
            query.runNumber,
            query.attemptNumber,
          );
    return privateJson({ data });
  });
}

export function POST(request: Request, context: Context) {
  return runOptimizationRequest(async () => {
    const { origin } = await requireAdmin();
    assertBenchmarkFreezeOrigin(request, origin);
    const experimentId = depotId.parse((await context.params).id);
    const input = attemptBody.parse(await readJson(request, 4096));
    return privateJson(
      {
        data: await optimizationResults().service.executeAttempt({
          ...input,
          experimentId,
        }),
      },
      201,
    );
  });
}
