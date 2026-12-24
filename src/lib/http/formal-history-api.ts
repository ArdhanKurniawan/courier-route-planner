import "server-only";

import { Buffer } from "node:buffer";
import { createFormalExperimentService, FormalHistoryDetailError } from "@/application/optimization/formal-experiment-service";
import { assertDepotEnvironment } from "@/config/depot-env";
import { getDatabase } from "@/db/client";
import { createBenchmarkCaseRepository } from "@/db/repositories/benchmark-case-repository";
import { createDistanceMatrixRepository } from "@/db/repositories/distance-matrix-repository";
import { createFormalExperimentRepository } from "@/db/repositories/formal-experiment-repository";
import type { FormalExecutionIdentity, FormalHistory } from "@/lib/validation/formal-benchmark-artifact";
import { formalHistoryDetailLimits, formalHistoryDetailResponse, formalHistoryListResponse } from "@/lib/validation/formal-history";

export function isFormalHistoryAvailable(environment: string, env = process.env) {
  if (env.NODE_ENV !== "production" || env.VERCEL !== "1" || env.APP_ENV !== environment) return false;

  const testing = environment === "testing" && env.VERCEL_ENV === "preview" &&
    env.VERCEL_TARGET_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "testing";
  const production = environment === "production" && env.VERCEL_ENV === "production" &&
    env.VERCEL_TARGET_ENV === "production" && env.VERCEL_GIT_COMMIT_REF === "main";
  return testing || production;
}

function formalHistoryService(acquire: () => ReturnType<typeof getDatabase>) {
  assertDepotEnvironment();
  return createFormalExperimentService({
    cases: createBenchmarkCaseRepository(),
    matrices: createDistanceMatrixRepository(),
    repository: createFormalExperimentRepository(acquire),
  });
}

export async function listFormalHistory() {
  const headers = await formalHistoryService(getDatabase).list();

  return formalHistoryListResponse.parse({
    data: headers.map(({ identity, status, evidence, counts, startedAt, completedAt }) => ({
      identity: { batchId: identity.batchId, environmentRef: identity.environmentRef },
      status,
      evidence,
      counts: {
        planned: counts.planned,
        actual: counts.actual,
        succeeded: counts.succeeded,
        failed: counts.failed,
        incomplete: counts.incomplete,
      },
      startedAt,
      completedAt,
    })),
  });
}

export function serializeFormalHistoryDetail(history: FormalHistory) {
  const projected = formalHistoryDetailResponse.parse({
    data: {
      identity: history.identity,
      status: history.status,
      evidence: history.evidence,
      counts: history.counts,
      startedAt: history.startedAt,
      completedAt: history.completedAt,
      provider: history.plan.provider.id,
      profile: history.plan.provider.profile,
      algorithmVersion: history.plan.algorithmVersion,
      timingKind: history.environment.timer.source,
      datasets: history.plan.datasets.map(({ datasetId, role, benchmarkCaseId, distanceMatrixId, inputHash, matrixHash }, index) => ({
        datasetId, role, benchmarkCaseId, distanceMatrixId, inputHash, matrixHash,
        actualOrderCount: history.datasets[index].source.actualOrderCount,
        matrixGeneratedAt: history.datasets[index].provenance.generatedAt,
      })),
      attempts: history.attempts.map(({ datasetId, runOrdinal, runRole, status, reason, elapsedMs, result }) => ({
        datasetId, runOrdinal, runRole, status, reason, elapsedMs,
        result: result && {
          baseline: { totalDistanceM: result.baseline.totalDistanceM },
          hybrid: { totalDistanceM: result.hybrid.totalDistanceM },
          distanceSavedM: result.distanceSavedM,
          improvementPercentage: result.improvementPercentage,
          routeValid: result.routeValid,
        },
      })),
    },
  });
  const body = JSON.stringify(projected);
  // Check the exact uncompressed body, including the response envelope.
  if (Buffer.byteLength(body, "utf8") > formalHistoryDetailLimits.responseBytes)
    throw new FormalHistoryDetailError("HISTORY_DETAIL_LIMIT");
  return body;
}

export async function readFormalHistoryDetail(identity: FormalExecutionIdentity, requestSignal: AbortSignal) {
  const deadline = performance.now() + formalHistoryDetailLimits.sqlTimeoutMs;
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(formalHistoryDetailLimits.sqlTimeoutMs)]);
  const history = await formalHistoryService(() => getDatabase(signal))
    .detailForWeb(identity, { signal, deadline });
  return history && serializeFormalHistoryDetail(history);
}
