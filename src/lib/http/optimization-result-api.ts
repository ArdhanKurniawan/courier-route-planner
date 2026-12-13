import "server-only";

import { ZodError } from "zod";
import { createOptimizationResultService } from "@/application/optimization/optimization-result-service";
import { createRunOptimizationService } from "@/application/optimization/run-optimization-service";
import { createBenchmarkCaseRepository } from "@/db/repositories/benchmark-case-repository";
import { createDistanceMatrixRepository } from "@/db/repositories/distance-matrix-repository";
import { createOptimizationResultRepository } from "@/db/repositories/optimization-result-repository";
import { OptimizationResultError } from "@/lib/validation/optimization-result";
import { errorResponse, HttpError } from "./request-security";

export function optimizationResults() {
  const cases = createBenchmarkCaseRepository();
  const matrices = createDistanceMatrixRepository();
  const repository = createOptimizationResultRepository();
  const { run } = createRunOptimizationService(cases, matrices);
  return {
    repository,
    service: createOptimizationResultService({
      cases,
      matrices,
      repository,
      runOptimization: run,
    }),
  };
}

const errors = {
  INVALID_INPUT: [400, "Invalid optimization input."],
  EXPERIMENT_NOT_FOUND: [404, "Experiment not found."],
  ATTEMPT_NOT_FOUND: [404, "Optimization attempt not found."],
  ATTEMPT_NOT_SUCCEEDED: [
    409,
    "Visualization is available for successful attempts.",
  ],
  BENCHMARK_INPUT_MISMATCH: [
    409,
    "Benchmark Case or Distance Matrix is missing or no longer matches.",
  ],
  RESULT_INVALID: [503, "Optimization result could not be verified."],
  REQUEST_CONFLICT: [
    409,
    "Request ID is already bound to a different operation.",
  ],
  ATTEMPT_CONFLICT: [
    409,
    "Attempt slot is occupied or the previous attempt is ineligible.",
  ],
  UNAVAILABLE: [503, "Optimization results are unavailable."],
  CORRUPT_RESULT: [503, "Stored optimization result could not be verified."],
  COMMIT_UNKNOWN: [503, "Commit outcome is unknown. Check the stored result."],
  ROLLBACK_UNKNOWN: [
    503,
    "Rollback outcome is unknown. Check the stored result.",
  ],
} satisfies Record<OptimizationResultError["code"], readonly [number, string]>;

export async function runOptimizationRequest(
  operation: () => Promise<Response>,
) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof ZodError)
      return errorResponse(
        new HttpError(400, "INVALID_INPUT", "Invalid optimization input."),
      );
    if (error instanceof OptimizationResultError) {
      const [status, message] = errors[error.code];
      return errorResponse(new HttpError(status, error.code, message));
    }
    return errorResponse(error);
  }
}
