import "server-only";

import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { BenchmarkCaseError, type BenchmarkCaseRepository } from "@/application/benchmark-cases/benchmark-case-service";
import { DistanceMatrixError, type DistanceMatrixRepository } from "@/application/distance-matrices/distance-matrix-service";
import { validateRouteResult, type DistanceMatrix, type Route } from "@/domain/route-validator";
import {
  FormalArtifactError,
  formalArtifactLimits,
  parseFormalBenchmarkArtifact,
  type FormalExecutionIdentity,
  type FormalHistory,
} from "@/lib/validation/formal-benchmark-artifact";
import { formalDatasetEvidence, verifyFormalBenchmarkBundle } from "./formal-benchmark-plan";

export type FormalExperimentEntry = Readonly<{
  artifactSha256: string;
  rawBytes: Uint8Array;
  history: FormalHistory;
}>;
export type FormalHistorySummary = Pick<FormalHistory, "identity" | "status" | "evidence" | "startedAt" | "completedAt" | "counts">;

export type FormalWebReadBudget = Readonly<{ signal: AbortSignal; deadline: number }>;

export class FormalHistoryDetailError extends Error {
  constructor(readonly code: "UNAVAILABLE" | "CORRUPT_HISTORY" | "HISTORY_DETAIL_LIMIT") {
    super(code);
    this.name = "FormalHistoryDetailError";
  }
}

export type FormalExperimentRepository = {
  findByExecution(identity: FormalExecutionIdentity, webRead?: FormalWebReadBudget): Promise<FormalExperimentEntry | null>;
  list(limit: number): Promise<readonly FormalHistorySummary[]>;
  // Publish once under a unique execution key. Return only after confirmed commit.
  // Report CONFLICT on a duplicate key and preserve ambiguous transaction outcomes.
  append(entry: FormalExperimentEntry): Promise<void>;
};

type Failure = "CONFLICT" | "SNAPSHOT_MISMATCH" | "RESULT_MISMATCH" | "UNAVAILABLE" | "COMMIT_UNKNOWN" | "ROLLBACK_UNKNOWN";
export class FormalExperimentError extends Error {
  constructor(readonly code: Failure) {
    super(code);
    this.name = "FormalExperimentError";
  }
}

function verifyNearestNeighbor(matrix: DistanceMatrix, route: Route) {
  const visited = new Set([0]);
  for (let position = 1; position < matrix.length; position++) {
    const costs = matrix[route[position - 1]];
    const selected = route[position];
    // Check the declared step against all remaining candidates without invoking a solver.
    for (let candidate = 1; candidate < costs.length; candidate++) {
      if (!visited.has(candidate) && (costs[candidate] < costs[selected] ||
        (costs[candidate] === costs[selected] && candidate < selected)))
        throw new FormalExperimentError("RESULT_MISMATCH");
    }
    visited.add(selected);
  }
}

function verifyResults(history: FormalHistory, matrices: ReadonlyMap<string, DistanceMatrix>) {
  const first = new Map<string, NonNullable<FormalHistory["attempts"][number]["result"]>>();
  for (const attempt of history.attempts) {
    if (!attempt.result) continue;
    const matrix = matrices.get(attempt.datasetId);
    if (!matrix) throw new FormalExperimentError("RESULT_MISMATCH");
    try {
      validateRouteResult(matrix, attempt.result.baseline);
      validateRouteResult(matrix, attempt.result.hybrid);
      verifyNearestNeighbor(matrix, attempt.result.baseline.route);
    } catch {
      throw new FormalExperimentError("RESULT_MISMATCH");
    }
    const previous = first.get(attempt.datasetId);
    const mismatch = previous !== undefined && !isDeepStrictEqual(previous, attempt.result);
    if ((attempt.reason === "DETERMINISM_MISMATCH") !== mismatch)
      throw new FormalExperimentError("RESULT_MISMATCH");
    if (!previous && attempt.status === "succeeded") first.set(attempt.datasetId, attempt.result);
  }
}

type Dependencies = Readonly<{
  cases: Pick<BenchmarkCaseRepository, "findById">;
  matrices: Pick<DistanceMatrixRepository, "findById">;
  repository: FormalExperimentRepository;
}>;

export function createFormalExperimentService({ cases, matrices, repository }: Dependencies) {
  async function find(identity: FormalExecutionIdentity, webRead?: FormalWebReadBudget) {
    try {
      const entry = webRead
        ? await repository.findByExecution(identity, webRead)
        : await repository.findByExecution(identity);
      if (entry && !isDeepStrictEqual(entry.history.identity, identity)) {
        if (webRead) throw new FormalHistoryDetailError("CORRUPT_HISTORY");
        throw new FormalExperimentError("UNAVAILABLE");
      }
      return entry;
    } catch (error) {
      if (webRead) {
        if (error instanceof FormalHistoryDetailError) throw error;
        throw new FormalHistoryDetailError("UNAVAILABLE");
      }
      throw new FormalExperimentError("UNAVAILABLE");
    }
  }

  async function verifySnapshots(history: FormalHistory) {
    const snapshots = [];
    // Keep the bounded lookups sequential. A partial artifact still declares every dataset.
    for (const { datasetId, benchmarkCaseId, distanceMatrixId } of history.plan.datasets) {
      try {
        const benchmarkCase = await cases.findById(benchmarkCaseId);
        const distanceMatrix = benchmarkCase && await matrices.findById(benchmarkCaseId, distanceMatrixId);
        if (!benchmarkCase || !distanceMatrix) throw new FormalExperimentError("SNAPSHOT_MISMATCH");
        snapshots.push({ datasetId, benchmarkCase, distanceMatrix });
      } catch (error) {
        if (error instanceof FormalExperimentError) throw error;
        if ((error instanceof BenchmarkCaseError && error.code === "CORRUPT_BENCHMARK_CASE") ||
            (error instanceof DistanceMatrixError && error.code === "CORRUPT_MATRIX"))
          throw new FormalExperimentError("SNAPSHOT_MISMATCH");
        throw new FormalExperimentError("UNAVAILABLE");
      }
    }
    try {
      const { datasets } = verifyFormalBenchmarkBundle({ plan: history.plan, snapshots });
      const expected = datasets.map((dataset) => ({ datasetId: dataset.item.datasetId, ...formalDatasetEvidence(dataset) }));
      if (!isDeepStrictEqual(expected, history.datasets)) throw new FormalExperimentError("SNAPSHOT_MISMATCH");
      return new Map(datasets.map(({ item, matrix }) => [item.datasetId, matrix.matrix]));
    } catch {
      throw new FormalExperimentError("SNAPSHOT_MISMATCH");
    }
  }

  function replay(entry: FormalExperimentEntry, digest: string) {
    if (entry.artifactSha256 !== digest) throw new FormalExperimentError("CONFLICT");
    return { outcome: "replayed" as const, history: structuredClone(entry.history), artifactSha256: digest };
  }

  return {
    async list() {
      try { return structuredClone(await repository.list(25)); }
      catch { throw new FormalExperimentError("UNAVAILABLE"); }
    },
    async detail(identity: FormalExecutionIdentity) {
      const entry = await find(identity);
      return entry ? structuredClone(entry.history) : null;
    },
    async detailForWeb(identity: FormalExecutionIdentity, budget: FormalWebReadBudget) {
      return (await find(identity, budget))?.history ?? null;
    },
    async importArtifact(bytes: Uint8Array) {
      if (bytes.byteLength > formalArtifactLimits.bytes) throw new FormalArtifactError("ARTIFACT_LIMIT");
      const rawBytes = new Uint8Array(bytes);
      const { history } = parseFormalBenchmarkArtifact(rawBytes);
      const artifactSha256 = createHash("sha256").update(rawBytes).digest("hex");
      const existing = await find(history.identity);
      if (existing) return replay(existing, artifactSha256);

      verifyResults(history, await verifySnapshots(history));
      const verified = { ...history, evidence: "snapshot-and-routes-verified" as const };
      try {
        await repository.append({ artifactSha256, rawBytes, history: verified });
      } catch (error) {
        // A generic append failure cannot tell us whether the repository committed.
        const failure = error instanceof FormalExperimentError ? error : new FormalExperimentError("COMMIT_UNKNOWN");
        if (!["CONFLICT", "COMMIT_UNKNOWN", "ROLLBACK_UNKNOWN"].includes(failure.code)) throw failure;
        let recovered: FormalExperimentEntry | null;
        try { recovered = await find(history.identity); }
        catch { throw failure; }
        if (recovered) return replay(recovered, artifactSha256);
        throw failure;
      }
      return { outcome: "appended" as const, history: structuredClone(verified), artifactSha256 };
    },
  };
}
