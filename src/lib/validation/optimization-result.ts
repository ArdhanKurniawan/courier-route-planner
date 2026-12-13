import { z } from "zod";
import { distanceMatrixPointLimit } from "@/domain/distance-matrix";
import { validateClosedTour } from "@/domain/route-validator";
import { depotId } from "./depot";
import { matrixRequestId } from "./distance-matrix";

export const optimizationAlgorithm = "NN_2OPT";
export const optimizationAlgorithmVersion = "nn-two-opt/v1";
export const operationalTimingKind = "operational-demo";
export const attemptOrdinal = z.number().int().positive().max(2_147_483_647);
export const resultTimestamp = z.iso.datetime({ precision: 3 });
const sha256 = z.string().regex(/^[a-f0-9]{64}$/u);
const meters = z.number().finite().nonnegative();
const count = z.number().int().nonnegative().max(2_147_483_647);
const customerCount = count.min(1).max(distanceMatrixPointLimit - 1);
const routePoint = z.strictObject({
  routeKind: z.enum(["baseline", "hybrid"]),
  sequenceNumber: count.max(distanceMatrixPointLimit),
  nodeIndex: count.max(distanceMatrixPointLimit - 1),
  distanceFromPreviousM: meters.nullable(),
});

export const experimentCreateRequest = z.strictObject({
  requestId: matrixRequestId,
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  expectedInputHash: sha256,
  expectedMatrixHash: sha256,
});
export const experimentDefinition = z.strictObject({
  requestId: matrixRequestId,
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  inputHash: sha256,
  matrixHash: sha256,
  algorithm: z.literal(optimizationAlgorithm),
  algorithmVersion: z.literal(optimizationAlgorithmVersion),
  createdAt: resultTimestamp,
});
export const storedExperiment = experimentDefinition.extend({ id: depotId });
export const experimentAttemptRequest = z.strictObject({
  experimentId: depotId,
  requestId: matrixRequestId,
  runNumber: attemptOrdinal,
  attemptNumber: attemptOrdinal,
});
export const persistedFailureCode = z.enum([
  "ALGORITHM_INVALID_ROUTE",
  "ALGORITHM_NUMERICAL_ERROR",
  "BENCHMARK_RUN_FAILED",
]);
const metrics = z.strictObject({
  baselineDistanceM: meters,
  hybridDistanceM: meters,
  distanceSavedM: meters,
  improvementPercentage: z.number().finite().min(0).max(100).nullable(),
  executionTimeMs: z.number().finite().nonnegative(),
  customerCount,
  visitedCustomerCount: customerCount,
  routeValid: z.literal(true),
  twoOptPasses: count,
  acceptedImprovements: count,
});
const attemptBase = experimentAttemptRequest.extend({
  benchmarkCaseId: depotId,
  timingKind: z.literal(operationalTimingKind),
  startedAt: resultTimestamp,
  completedAt: resultTimestamp,
});
const successfulAttempt = attemptBase.extend({
  status: z.literal("succeeded"),
  metrics,
  failureCode: z.null(),
  routePoints: z.array(routePoint).max(2 * (distanceMatrixPointLimit + 1)),
});
const failedAttempt = attemptBase.extend({
  status: z.literal("failed"),
  metrics: z.null(),
  failureCode: persistedFailureCode,
  routePoints: z.tuple([]),
});

function routeMatches(
  points: z.output<typeof routePoint>[],
  kind: "baseline" | "hybrid",
  nodeCount: number,
  expectedDistance: number,
): boolean {
  if (
    points.some(
      (point, index) =>
        point.sequenceNumber !== index ||
        point.routeKind !== kind ||
        (point.distanceFromPreviousM === null) !== (index === 0),
    )
  )
    return false;
  try {
    validateClosedTour(
      points.map(({ nodeIndex }) => nodeIndex),
      nodeCount,
    );
  } catch {
    return false;
  }
  return (
    points.reduce(
      (sum, point) => sum + (point.distanceFromPreviousM ?? 0),
      0,
    ) === expectedDistance
  );
}

export const newExperimentAttempt = z
  .discriminatedUnion("status", [successfulAttempt, failedAttempt])
  .refine((attempt) => attempt.completedAt >= attempt.startedAt, {
    path: ["completedAt"],
    message: "Completion must not precede the attempt start.",
  })
  .refine(
    (attempt) => {
      if (attempt.status === "failed") return true;
      const m = attempt.metrics;
      const size = m.customerCount + 1;
      const routeLength = size + 1;
      const saved = m.baselineDistanceM - m.hybridDistanceM;
      // NN_2OPT v1 adds a final pass without improvement whenever a reversal is possible.
      const expectedPasses =
        m.customerCount === 1 ? 0 : m.acceptedImprovements + 1;
      return (
        m.customerCount === m.visitedCustomerCount &&
        m.acceptedImprovements <= m.twoOptPasses &&
        m.twoOptPasses === expectedPasses &&
        saved > 0 === m.acceptedImprovements > 0 &&
        saved === m.distanceSavedM &&
        m.improvementPercentage ===
          (m.baselineDistanceM === 0
            ? null
            : (saved / m.baselineDistanceM) * 100) &&
        routeMatches(
          attempt.routePoints.slice(0, routeLength),
          "baseline",
          size,
          m.baselineDistanceM,
        ) &&
        routeMatches(
          attempt.routePoints.slice(routeLength),
          "hybrid",
          size,
          m.hybridDistanceM,
        )
      );
    },
    { message: "Metrics and closed tours must agree." },
  );

export type ExperimentDefinition = z.output<typeof experimentDefinition>;
export type StoredExperiment = z.output<typeof storedExperiment>;
export type NewExperimentAttempt = z.output<typeof newExperimentAttempt>;
export type StoredExperimentAttempt = NewExperimentAttempt & { id: string };

type Failure =
  | "INVALID_INPUT"
  | "EXPERIMENT_NOT_FOUND"
  | "ATTEMPT_NOT_FOUND"
  | "ATTEMPT_NOT_SUCCEEDED"
  | "BENCHMARK_INPUT_MISMATCH"
  | "RESULT_INVALID"
  | "REQUEST_CONFLICT"
  | "ATTEMPT_CONFLICT"
  | "UNAVAILABLE"
  | "CORRUPT_RESULT"
  | "COMMIT_UNKNOWN"
  | "ROLLBACK_UNKNOWN";

export class OptimizationResultError extends Error {
  constructor(
    readonly code: Failure,
    readonly requestId?: string,
  ) {
    super(code);
    this.name = "OptimizationResultError";
  }
}

export type ExperimentResultRepository = {
  findExperiment(id: string): Promise<StoredExperiment | null>;
  findExperimentByRequestId(
    requestId: string,
  ): Promise<StoredExperiment | null>;
  appendExperiment(definition: ExperimentDefinition): Promise<StoredExperiment>;
  findAttemptByRequestId(
    experimentId: string,
    requestId: string,
  ): Promise<StoredExperimentAttempt | null>;
  findAttemptBySlot(
    experimentId: string,
    runNumber: number,
    attemptNumber: number,
  ): Promise<StoredExperimentAttempt | null>;
  appendAttempt(
    experiment: StoredExperiment,
    attempt: NewExperimentAttempt,
  ): Promise<StoredExperimentAttempt>;
};
