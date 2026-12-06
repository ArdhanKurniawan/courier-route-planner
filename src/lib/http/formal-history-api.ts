import "server-only";

import { createFormalExperimentService } from "@/application/optimization/formal-experiment-service";
import { assertDepotEnvironment } from "@/config/depot-env";
import { getDatabase } from "@/db/client";
import { createBenchmarkCaseRepository } from "@/db/repositories/benchmark-case-repository";
import { createDistanceMatrixRepository } from "@/db/repositories/distance-matrix-repository";
import { createFormalExperimentRepository } from "@/db/repositories/formal-experiment-repository";
import { formalHistoryListResponse } from "@/lib/validation/formal-history";

export function isFormalHistoryTesting(env = process.env) {
  return env.NODE_ENV === "production" &&
    env.APP_ENV === "testing" &&
    env.VERCEL === "1" &&
    env.VERCEL_ENV === "preview" &&
    env.VERCEL_TARGET_ENV === "preview" &&
    env.VERCEL_GIT_COMMIT_REF === "testing";
}

export async function listFormalHistory() {
  assertDepotEnvironment();
  const service = createFormalExperimentService({
    cases: createBenchmarkCaseRepository(),
    matrices: createDistanceMatrixRepository(),
    repository: createFormalExperimentRepository(getDatabase),
  });
  const headers = await service.list();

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
