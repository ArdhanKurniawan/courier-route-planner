import "server-only";

import { isDeepStrictEqual } from "node:util";
import {
  BenchmarkCaseError,
  type BenchmarkCaseRepository,
} from "@/application/benchmark-cases/benchmark-case-service";
import {
  DistanceMatrixError,
  type DistanceMatrixRepository,
} from "@/application/distance-matrices/distance-matrix-service";
import { buildBenchmarkInput, type BenchmarkInputSnapshot } from "@/domain/benchmark-input";
import {
  restoreDistanceMatrixSnapshot,
  type DistanceMatrixSnapshot,
} from "@/domain/distance-matrix";
import { validateRouteResult, type Tour } from "@/domain/route-validator";
import { depotId } from "@/lib/validation/depot";
import { matrixRequestId } from "@/lib/validation/distance-matrix";
import {
  experimentAttemptRequest,
  experimentCreateRequest,
  newExperimentAttempt,
  operationalTimingKind,
  optimizationAlgorithm,
  optimizationAlgorithmVersion,
  OptimizationResultError,
  persistedFailureCode,
  storedExperiment,
  type ExperimentResultRepository,
  type StoredExperiment,
} from "@/lib/validation/optimization-result";
import type { OptimizationVisualization } from "@/lib/validation/optimization-visualization";
import {
  RunOptimizationError,
  type RunOptimizationInput,
  type RunOptimizationResult,
} from "./run-optimization-service";

type Dependencies = {
  cases: Pick<BenchmarkCaseRepository, "findById">;
  matrices: Pick<DistanceMatrixRepository, "findById">;
  repository: ExperimentResultRepository;
  runOptimization(input: RunOptimizationInput): Promise<RunOptimizationResult>;
  clock?: () => Date;
};

function frozenIdentity(experiment: StoredExperiment) {
  const { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash } =
    experiment;
  return { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash };
}

function matrixProvenance(snapshot: DistanceMatrixSnapshot) {
  const {
    version,
    provider,
    endpoint,
    profile,
    options,
    unit,
    directed,
    provenance,
  } = snapshot;
  return {
    version,
    provider,
    endpoint,
    profile,
    options,
    unit,
    directed,
    provenance,
  };
}

function checkedResult(
  result: RunOptimizationResult,
  experiment: StoredExperiment,
  snapshot: DistanceMatrixSnapshot,
) {
  try {
    const {
      benchmarkCaseId,
      distanceMatrixId,
      inputHash,
      matrixHash,
      algorithm,
      algorithmVersion,
      baseline,
      hybrid,
      evaluation,
    } = result;
    if (
      !isDeepStrictEqual(
        { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash },
        frozenIdentity(experiment),
      ) ||
      algorithm !== experiment.algorithm ||
      algorithmVersion !== experiment.algorithmVersion ||
      result.actualProvider !== (snapshot.provenance.actualProvider ?? null) ||
      !isDeepStrictEqual(result.matrixProvenance, matrixProvenance(snapshot)) ||
      !isDeepStrictEqual(evaluation.nodeOrder, snapshot.nodeOrder) ||
      !isDeepStrictEqual(evaluation.zeroPairs, snapshot.zeroPairs) ||
      evaluation.customerCount !== snapshot.nodeOrder.length - 1 ||
      hybrid.timingKind !== operationalTimingKind
    )
      throw new Error("Result metadata mismatch.");

    validateRouteResult(snapshot.matrix, baseline);
    validateRouteResult(snapshot.matrix, hybrid);
    function routePoints(routeKind: "baseline" | "hybrid", tour: Tour) {
      return tour.route.map((nodeIndex, sequenceNumber) => ({
        routeKind,
        sequenceNumber,
        nodeIndex,
        distanceFromPreviousM:
          sequenceNumber === 0
            ? null
            : snapshot.matrix[tour.route[sequenceNumber - 1]][nodeIndex],
      }));
    }
    return {
      status: "succeeded" as const,
      metrics: {
        baselineDistanceM: baseline.totalDistanceM,
        hybridDistanceM: hybrid.totalDistanceM,
        distanceSavedM: evaluation.distanceSavedM,
        improvementPercentage: evaluation.improvementPercentage,
        executionTimeMs: hybrid.executionTimeMs,
        customerCount: evaluation.customerCount,
        visitedCustomerCount: evaluation.visitedCustomerCount,
        routeValid: evaluation.routeValid,
        twoOptPasses: hybrid.twoOptPasses,
        acceptedImprovements: hybrid.acceptedImprovements,
      },
      routePoints: [
        ...routePoints("baseline", baseline),
        ...routePoints("hybrid", hybrid),
      ],
      failureCode: null,
    };
  } catch {
    throw new OptimizationResultError("RESULT_INVALID");
  }
}

function checkedFailure(error: unknown, experiment: StoredExperiment) {
  if (!(error instanceof RunOptimizationError) || error.code === "UNAVAILABLE")
    throw new OptimizationResultError("UNAVAILABLE");
  const failure = persistedFailureCode.safeParse(error.code);
  if (!failure.success)
    throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
  if (!isDeepStrictEqual(error.runIdentity, frozenIdentity(experiment)))
    throw new OptimizationResultError("RESULT_INVALID");
  return {
    status: "failed" as const,
    metrics: null,
    routePoints: [],
    failureCode: failure.data,
  };
}

export function createOptimizationResultService({
  cases,
  matrices,
  repository,
  runOptimization,
  clock = () => new Date(),
}: Dependencies) {
  async function verifyFrozenInput(input: RunOptimizationInput) {
    const {
      benchmarkCaseId,
      distanceMatrixId,
      expectedInputHash,
      expectedMatrixHash,
    } = input;
    let archived, stored;
    try {
      archived = await cases.findById(benchmarkCaseId);
      stored =
        archived &&
        (await matrices.findById(benchmarkCaseId, distanceMatrixId));
    } catch (error) {
      if (
        (error instanceof BenchmarkCaseError &&
          error.code === "CORRUPT_BENCHMARK_CASE") ||
        (error instanceof DistanceMatrixError &&
          error.code === "CORRUPT_MATRIX")
      )
        throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
      throw new OptimizationResultError("UNAVAILABLE");
    }
    if (!archived || !stored)
      throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
    try {
      const [depot, ...orders] = archived.nodes;
      const benchmark = buildBenchmarkInput({
        scenario: {
          ...archived.scenario,
          customerCount: archived.configuredCustomerCount,
        },
        depot,
        orders,
        provenance: archived.provenance,
      });
      const {
        id,
        benchmarkCaseId: owner,
        requestId,
        matrixHash,
        comparisonEligible,
        zeroPairs,
        ...content
      } = stored;
      const snapshot = restoreDistanceMatrixSnapshot(
        content,
        expectedMatrixHash,
      );
      const expectedNodes = benchmark.nodes.map(
        ({ index, kind, id, latitude, longitude }) => ({
          index,
          kind,
          id,
          latitude,
          longitude,
        }),
      );
      if (
        benchmark.provenance.benchmarkCaseId !== benchmarkCaseId ||
        !benchmark.provenance.frozenAt ||
        benchmark.version !== archived.version ||
        benchmark.inputHash !== expectedInputHash ||
        benchmark.inputHash !== archived.inputHash ||
        benchmark.canonicalInput !== archived.canonicalInput ||
        benchmark.actualOrderCount !== archived.actualOrderCount ||
        benchmark.pointCount !== archived.pointCount ||
        !isDeepStrictEqual(benchmark.nodes, archived.nodes) ||
        id !== distanceMatrixId ||
        owner !== benchmarkCaseId ||
        !matrixRequestId.safeParse(requestId).success ||
        matrixHash !== expectedMatrixHash ||
        snapshot.inputHash !== benchmark.inputHash ||
        comparisonEligible !== snapshot.comparisonEligible ||
        !isDeepStrictEqual(snapshot.zeroPairs, zeroPairs) ||
        !isDeepStrictEqual(snapshot.nodeOrder, expectedNodes)
      )
        throw new Error("Snapshot mismatch.");
      return { snapshot, benchmark };
    } catch {
      throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
    }
  }

  async function readVerifiedVisualization(
    rawExperimentId: unknown,
    rawRequestId: unknown,
  ): Promise<{ view: OptimizationVisualization; snapshot: DistanceMatrixSnapshot; benchmark: BenchmarkInputSnapshot }> {
    const experimentId = depotId.parse(rawExperimentId);
    const requestId = matrixRequestId.parse(rawRequestId);
    const archived = await repository.findExperiment(experimentId);
    if (!archived) throw new OptimizationResultError("EXPERIMENT_NOT_FOUND");
    const experiment = storedExperiment.safeParse(archived);
    if (!experiment.success || experiment.data.id !== experimentId)
      throw new OptimizationResultError("CORRUPT_RESULT");
    const { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash } =
      experiment.data;
    const stored = await repository.findAttemptByRequestId(
      experimentId,
      requestId,
    );
    if (!stored) throw new OptimizationResultError("ATTEMPT_NOT_FOUND");
    const { id: attemptId, ...candidate } = stored;
    const attempt = newExperimentAttempt.safeParse(candidate);
    if (
      !attempt.success ||
      !depotId.safeParse(attemptId).success ||
      attempt.data.experimentId !== experimentId ||
      attempt.data.requestId !== requestId ||
      attempt.data.benchmarkCaseId !== benchmarkCaseId
    )
      throw new OptimizationResultError("CORRUPT_RESULT");
    if (attempt.data.status !== "succeeded")
      throw new OptimizationResultError("ATTEMPT_NOT_SUCCEEDED");
    const { snapshot, benchmark } = await verifyFrozenInput({
      benchmarkCaseId,
      distanceMatrixId,
      expectedInputHash: inputHash,
      expectedMatrixHash: matrixHash,
    });
    const { metrics, routePoints } = attempt.data;
    const pointCount = snapshot.nodeOrder.length;
    if (metrics.customerCount !== pointCount - 1)
      throw new OptimizationResultError("CORRUPT_RESULT");
    function verifyRoute(points: typeof routePoints) {
      return points.map((point, index) => {
        const expected =
          index === 0
            ? null
            : snapshot.matrix[points[index - 1].nodeIndex][point.nodeIndex];
        if (point.distanceFromPreviousM !== expected)
          throw new OptimizationResultError("CORRUPT_RESULT");
        return point.nodeIndex;
      });
    }
    const baseline = verifyRoute(routePoints.slice(0, pointCount + 1));
    const hybrid = verifyRoute(routePoints.slice(pointCount + 1));
    const view: OptimizationVisualization = {
      experimentId,
      requestId,
      attemptId,
      benchmarkCaseId,
      distanceMatrixId,
      inputHash,
      matrixHash,
      points: [...snapshot.nodeOrder],
      routes: { baseline, hybrid },
      roadGeometryAvailable: false,
      geometryUnavailable: snapshot.provenance.actualProvider
        ? "DISABLED"
        : "PROVENANCE_UNAVAILABLE",
    };
    return { view, snapshot, benchmark };
  }

  return {
    async createExperiment(raw: unknown) {
      const parsed = experimentCreateRequest.safeParse(raw);
      if (!parsed.success) throw new OptimizationResultError("INVALID_INPUT");
      const {
        requestId,
        benchmarkCaseId,
        distanceMatrixId,
        expectedInputHash,
        expectedMatrixHash,
      } = parsed.data;
      const requested = {
        benchmarkCaseId,
        distanceMatrixId,
        inputHash: expectedInputHash,
        matrixHash: expectedMatrixHash,
      };
      const existing = await repository.findExperimentByRequestId(requestId);
      if (existing) {
        if (
          existing.requestId !== requestId ||
          !isDeepStrictEqual(frozenIdentity(existing), requested) ||
          existing.algorithm !== optimizationAlgorithm ||
          existing.algorithmVersion !== optimizationAlgorithmVersion
        )
          throw new OptimizationResultError("REQUEST_CONFLICT", requestId);
        return existing;
      }
      await verifyFrozenInput(parsed.data);
      return repository.appendExperiment({
        ...requested,
        requestId,
        algorithm: optimizationAlgorithm,
        algorithmVersion: optimizationAlgorithmVersion,
        createdAt: clock().toISOString(),
      });
    },

    async executeAttempt(raw: unknown) {
      const parsed = experimentAttemptRequest.safeParse(raw);
      if (!parsed.success) throw new OptimizationResultError("INVALID_INPUT");
      const { experimentId, requestId, runNumber, attemptNumber } = parsed.data;
      const experiment = await repository.findExperiment(experimentId);
      if (!experiment)
        throw new OptimizationResultError("EXPERIMENT_NOT_FOUND");
      if (
        experiment.id !== experimentId ||
        experiment.algorithm !== optimizationAlgorithm ||
        experiment.algorithmVersion !== optimizationAlgorithmVersion
      )
        throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
      let existing = await repository.findAttemptByRequestId(
        experimentId,
        requestId,
      );
      if (!existing) {
        // The original request can commit between these two independent reads.
        const occupied = await repository.findAttemptBySlot(
          experimentId,
          runNumber,
          attemptNumber,
        );
        if (occupied && occupied.requestId !== requestId)
          throw new OptimizationResultError("ATTEMPT_CONFLICT", requestId);
        existing = occupied;
      }
      if (existing) {
        if (
          existing.requestId !== requestId ||
          existing.experimentId !== experimentId ||
          existing.benchmarkCaseId !== experiment.benchmarkCaseId ||
          existing.runNumber !== runNumber ||
          existing.attemptNumber !== attemptNumber
        )
          throw new OptimizationResultError("REQUEST_CONFLICT", requestId);
        return existing;
      }
      if (attemptNumber > 1) {
        const previous = await repository.findAttemptBySlot(
          experimentId,
          runNumber,
          attemptNumber - 1,
        );
        if (previous?.status !== "failed")
          throw new OptimizationResultError("ATTEMPT_CONFLICT", requestId);
      }

      const { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash } =
        experiment;
      const input = {
        benchmarkCaseId,
        distanceMatrixId,
        expectedInputHash: inputHash,
        expectedMatrixHash: matrixHash,
      };
      const { snapshot } = await verifyFrozenInput(input);
      const startedAt = clock().toISOString();
      const outcome = await runOptimization(input).then(
        (result) => checkedResult(result, experiment, snapshot),
        (error: unknown) => checkedFailure(error, experiment),
      );
      const attempt = newExperimentAttempt.safeParse({
        ...parsed.data,
        ...outcome,
        benchmarkCaseId,
        timingKind: operationalTimingKind,
        startedAt,
        completedAt: clock().toISOString(),
      });
      if (!attempt.success) throw new OptimizationResultError("RESULT_INVALID");
      return repository.appendAttempt(experiment, attempt.data);
    },

    async recoverExperiment(rawRequestId: unknown) {
      const requestId = matrixRequestId.safeParse(rawRequestId);
      if (!requestId.success)
        throw new OptimizationResultError("INVALID_INPUT");
      return repository.findExperimentByRequestId(requestId.data);
    },

    readVerifiedVisualization,

    async recoverAttempt(rawExperimentId: unknown, rawRequestId: unknown) {
      const experimentId = depotId.safeParse(rawExperimentId);
      const requestId = matrixRequestId.safeParse(rawRequestId);
      if (!experimentId.success || !requestId.success)
        throw new OptimizationResultError("INVALID_INPUT");
      return repository.findAttemptByRequestId(
        experimentId.data,
        requestId.data,
      );
    },
  };
}
