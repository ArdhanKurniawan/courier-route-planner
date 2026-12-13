import "server-only";

import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  BenchmarkCaseError,
  type BenchmarkCaseRepository,
} from "@/application/benchmark-cases/benchmark-case-service";
import {
  DistanceMatrixError,
  type DistanceMatrixRepository,
} from "@/application/distance-matrices/distance-matrix-service";
import {
  buildBenchmarkInput,
  type BenchmarkInputSnapshot,
} from "@/domain/benchmark-input";
import {
  DistanceMatrixValidationError,
  restoreDistanceMatrixSnapshot,
  type DistanceMatrixSnapshot,
  type MatrixProviderId,
} from "@/domain/distance-matrix";
import { nearestNeighbor, nearestNeighborTwoOpt } from "@/domain/nn-two-opt";
import {
  validateRouteResult,
  type DistanceMatrix,
  type Tour,
} from "@/domain/route-validator";
import { depotId } from "@/lib/validation/depot";
import type { StoredDistanceMatrix } from "@/lib/validation/distance-matrix";

const sha256 = z.string().regex(/^[a-f0-9]{64}$/u);
export const runOptimizationInput = z.strictObject({
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  expectedInputHash: sha256,
  expectedMatrixHash: sha256,
});
export type RunOptimizationInput = z.output<typeof runOptimizationInput>;

type RunOptimizationIdentity = Readonly<{
  benchmarkCaseId: string;
  distanceMatrixId: string;
  inputHash: string;
  matrixHash: string;
}>;

export type RunOptimizationResult = RunOptimizationIdentity &
  Readonly<{
    actualProvider: MatrixProviderId | null;
    matrixProvenance: Readonly<
      Pick<
        DistanceMatrixSnapshot,
        | "version"
        | "provider"
        | "endpoint"
        | "profile"
        | "options"
        | "unit"
        | "directed"
        | "provenance"
      >
    >;
    algorithm: "NN_2OPT";
    algorithmVersion: "nn-two-opt/v1";
    baseline: Tour;
    hybrid: Tour &
      Readonly<{
        executionTimeMs: number;
        timingKind: "operational-demo";
        twoOptPasses: number;
        acceptedImprovements: number;
      }>;
    evaluation: Readonly<{
      distanceSavedM: number;
      /** Null means percentage improvement is undefined because the baseline cost is zero. */
      improvementPercentage: number | null;
      customerCount: number;
      visitedCustomerCount: number;
      routeValid: true;
      nodeOrder: DistanceMatrixSnapshot["nodeOrder"];
      zeroPairs: DistanceMatrixSnapshot["zeroPairs"];
    }>;
  }>;

export type RunOptimizationFailure =
  | "INVALID_INPUT"
  | "BENCHMARK_CASE_NOT_FOUND"
  | "DISTANCE_MATRIX_NOT_FOUND"
  | "BENCHMARK_INPUT_MISMATCH"
  | "DISTANCE_MATRIX_INVALID"
  | "ALGORITHM_INVALID_ROUTE"
  | "ALGORITHM_NUMERICAL_ERROR"
  | "BENCHMARK_RUN_FAILED"
  | "UNAVAILABLE";

export class RunOptimizationError extends Error {
  constructor(
    readonly code: RunOptimizationFailure,
    readonly runIdentity?: RunOptimizationIdentity,
    options?: ErrorOptions,
  ) {
    super(code, options);
    this.name = "RunOptimizationError";
  }
}

async function readSnapshot<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (
      error instanceof BenchmarkCaseError &&
      error.code === "CORRUPT_BENCHMARK_CASE"
    )
      throw new RunOptimizationError("BENCHMARK_INPUT_MISMATCH");
    if (error instanceof DistanceMatrixError && error.code === "CORRUPT_MATRIX")
      throw new RunOptimizationError("DISTANCE_MATRIX_INVALID");
    throw new RunOptimizationError("UNAVAILABLE");
  }
}

function verifyBenchmarkCase(
  snapshot: BenchmarkInputSnapshot,
  input: RunOptimizationInput,
) {
  let verified: BenchmarkInputSnapshot;
  try {
    const [depot, ...orders] = snapshot.nodes;
    verified = buildBenchmarkInput({
      scenario: {
        ...snapshot.scenario,
        customerCount: snapshot.configuredCustomerCount,
      },
      depot,
      orders,
      provenance: snapshot.provenance,
    });
  } catch {
    throw new RunOptimizationError("BENCHMARK_INPUT_MISMATCH");
  }
  if (
    verified.provenance.benchmarkCaseId !== input.benchmarkCaseId ||
    !verified.provenance.frozenAt ||
    verified.version !== snapshot.version ||
    verified.inputHash !== input.expectedInputHash ||
    verified.inputHash !== snapshot.inputHash ||
    verified.canonicalInput !== snapshot.canonicalInput ||
    verified.pointCount !== snapshot.pointCount ||
    verified.actualOrderCount !== snapshot.actualOrderCount ||
    !isDeepStrictEqual(verified.nodes, snapshot.nodes)
  ) {
    throw new RunOptimizationError("BENCHMARK_INPUT_MISMATCH");
  }
  return verified;
}

function verifyStoredMatrix(
  stored: StoredDistanceMatrix,
  benchmark: BenchmarkInputSnapshot,
  input: RunOptimizationInput,
) {
  if (
    stored.id !== input.distanceMatrixId ||
    stored.benchmarkCaseId !== input.benchmarkCaseId ||
    stored.inputHash !== benchmark.inputHash ||
    stored.matrixHash !== input.expectedMatrixHash
  )
    throw new RunOptimizationError("BENCHMARK_INPUT_MISMATCH");

  const {
    version,
    provider,
    endpoint,
    profile,
    options,
    unit,
    directed,
    inputHash,
    nodeOrder,
    matrix,
    snapping,
    provenance,
  } = stored;
  let verified: DistanceMatrixSnapshot;
  try {
    verified = restoreDistanceMatrixSnapshot(
      {
        version,
        provider,
        endpoint,
        profile,
        options,
        unit,
        directed,
        inputHash,
        nodeOrder,
        matrix,
        snapping,
        provenance,
      },
      input.expectedMatrixHash,
    );
  } catch (error) {
    throw new RunOptimizationError(
      error instanceof DistanceMatrixValidationError &&
        error.code === "INTEGRITY"
        ? "BENCHMARK_INPUT_MISMATCH"
        : "DISTANCE_MATRIX_INVALID",
    );
  }
  const expectedNodes = benchmark.nodes.map(
    ({ index, kind, id, latitude, longitude }) => ({
      index,
      kind,
      id,
      latitude,
      longitude,
    }),
  );
  if (!isDeepStrictEqual(verified.nodeOrder, expectedNodes))
    throw new RunOptimizationError("BENCHMARK_INPUT_MISMATCH");
  return verified;
}

function runSolver(
  matrix: DistanceMatrix,
  now: () => number,
  identity: RunOptimizationIdentity,
) {
  try {
    const started = now();
    const hybrid = nearestNeighborTwoOpt(matrix);
    const executionTimeMs = now() - started;

    if (!Number.isFinite(executionTimeMs) || executionTimeMs < 0)
      throw new RunOptimizationError("BENCHMARK_RUN_FAILED", identity);

    // NN reconstruction and both independent route checks are outside the timer.
    const baseline = nearestNeighbor(matrix);
    validateRouteResult(matrix, baseline);
    validateRouteResult(matrix, hybrid);
    if (
      baseline.totalDistanceM !== hybrid.diagnostics.nnInitialDistanceM ||
      hybrid.totalDistanceM > baseline.totalDistanceM
    )
      throw new RunOptimizationError("ALGORITHM_INVALID_ROUTE", identity);
    return { baseline, hybrid, executionTimeMs };
  } catch (error) {
    if (error instanceof RunOptimizationError) throw error;
    if (
      error instanceof Error &&
      (error.message === "ALGORITHM_INVALID_ROUTE" ||
        error.message === "ALGORITHM_NUMERICAL_ERROR" ||
        error.message === "DISTANCE_MATRIX_INVALID")
    )
      throw new RunOptimizationError(error.message, identity, { cause: error });
    throw new RunOptimizationError("BENCHMARK_RUN_FAILED", identity, {
      cause: error,
    });
  }
}

export function createRunOptimizationService(
  cases: Pick<BenchmarkCaseRepository, "findById">,
  matrices: Pick<DistanceMatrixRepository, "findById">,
  now = () => performance.now(),
) {
  return {
    async run(rawInput: unknown): Promise<RunOptimizationResult> {
      const parsed = runOptimizationInput.safeParse(rawInput);
      if (!parsed.success) throw new RunOptimizationError("INVALID_INPUT");
      const input = parsed.data;
      const { benchmarkCaseId, distanceMatrixId } = input;
      const frozen = await readSnapshot(() => cases.findById(benchmarkCaseId));
      if (!frozen) throw new RunOptimizationError("BENCHMARK_CASE_NOT_FOUND");
      const benchmark = verifyBenchmarkCase(frozen, input);
      const stored = await readSnapshot(() =>
        matrices.findById(benchmarkCaseId, distanceMatrixId),
      );
      if (!stored) throw new RunOptimizationError("DISTANCE_MATRIX_NOT_FOUND");
      const verified = verifyStoredMatrix(stored, benchmark, input);
      const identity = Object.freeze({
        benchmarkCaseId,
        distanceMatrixId,
        inputHash: verified.inputHash,
        matrixHash: verified.matrixHash,
      });
      const { baseline, hybrid, executionTimeMs } = runSolver(
        verified.matrix,
        now,
        identity,
      );
      const distanceSavedM = baseline.totalDistanceM - hybrid.totalDistanceM;
      const {
        version,
        provider,
        endpoint,
        profile,
        options,
        unit,
        directed,
        provenance,
      } = verified;
      return Object.freeze({
        ...identity,
        actualProvider: provenance.actualProvider ?? null,
        matrixProvenance: Object.freeze({
          version,
          provider,
          endpoint,
          profile,
          options,
          unit,
          directed,
          provenance,
        }),
        algorithm: hybrid.algorithm,
        algorithmVersion: "nn-two-opt/v1",
        baseline: Object.freeze({
          route: Object.freeze([...baseline.route]),
          totalDistanceM: baseline.totalDistanceM,
        }),
        hybrid: Object.freeze({
          route: Object.freeze([...hybrid.route]),
          totalDistanceM: hybrid.totalDistanceM,
          executionTimeMs,
          timingKind: "operational-demo",
          twoOptPasses: hybrid.diagnostics.twoOptPasses,
          acceptedImprovements: hybrid.diagnostics.acceptedImprovements,
        }),
        evaluation: Object.freeze({
          distanceSavedM,
          improvementPercentage:
            baseline.totalDistanceM === 0
              ? null
              : (distanceSavedM / baseline.totalDistanceM) * 100,
          customerCount: benchmark.actualOrderCount,
          visitedCustomerCount: hybrid.route.length - 2,
          routeValid: true,
          nodeOrder: verified.nodeOrder,
          zeroPairs: verified.zeroPairs,
        }),
      });
    },
  };
}
