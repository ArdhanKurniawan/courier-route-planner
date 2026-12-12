import { arithmeticMean, summarizeFormalResults } from "@/application/optimization/formal-results-summary";
import { parseFormalBenchmarkArtifact } from "@/lib/validation/formal-benchmark-artifact";

type DatasetMetrics = ReturnType<typeof summarizeFormalResults>[number]["metrics"];
type MetricKey = keyof DatasetMetrics;

function averageDatasetMetric(group: readonly { metrics: DatasetMetrics }[], key: MetricKey) {
  const metrics = group.map(({ metrics }) => metrics[key]);
  return {
    ...arithmeticMean(metrics.map(({ mean }) => mean)),
    attemptCount: metrics.reduce((total, { sampleCount }) => total + sampleCount, 0),
  };
}

function findDuplicateSource(datasets: readonly {
  dataset: { matrixHash: string; nodeOrder: readonly { kind: string; id: string }[] };
}[]) {
  const matrixHashes = new Set<string>();
  const orderIds = new Set<string>();
  for (const { dataset } of datasets) {
    if (matrixHashes.has(dataset.matrixHash)) return "matrix-hash";
    matrixHashes.add(dataset.matrixHash);
    for (const { kind, id } of dataset.nodeOrder) {
      // Formal datasets can share a depot. An Order ID belongs to one source Order.
      if (kind !== "order") continue;
      if (orderIds.has(id)) return "order";
      orderIds.add(id);
    }
  }
  return null;
}

type EvaluationDataset = {
  dataset: {
    role: "pilot" | "evaluation";
    matrixHash: string;
    nodeOrder: readonly { kind: string; id: string }[];
    actualOrderCount: number;
  };
  measured: { succeeded: number };
  metrics: DatasetMetrics;
};

function summarizeEvaluation(datasets: readonly EvaluationDataset[]) {
  const evaluation = datasets.filter(({ dataset }) => dataset.role === "evaluation");
  if (!evaluation.length) return { kind: "empty" as const };
  // The v1 parser already rejects duplicate Case IDs, Matrix IDs and input hashes.
  const duplicate = findDuplicateSource(evaluation);
  if (duplicate) return { kind: "duplicate" as const, duplicate };

  const bySize = new Map<number, EvaluationDataset[]>();
  for (const row of evaluation) {
    const count = row.dataset.actualOrderCount;
    const group = bySize.get(count) ?? [];
    group.push(row);
    bySize.set(count, group);
  }
  const groups = [...bySize].sort(([a], [b]) => a - b).map(([orderCount, group]) => ({
    orderCount,
    datasetCount: group.length,
    measuredSuccessCount: group.reduce((total, { measured }) => total + measured.succeeded, 0),
    metrics: {
      baselineDistanceM: averageDatasetMetric(group, "baselineDistanceM"),
      hybridDistanceM: averageDatasetMetric(group, "hybridDistanceM"),
      distanceSavedM: averageDatasetMetric(group, "distanceSavedM"),
      improvementPercentage: averageDatasetMetric(group, "improvementPercentage"),
      elapsedMs: averageDatasetMetric(group, "elapsedMs"),
    },
  }));
  return { kind: "available" as const, groups };
}

export function analyzeLocalArtifact(bytes: Uint8Array) {
  const { history } = parseFormalBenchmarkArtifact(bytes);
  const datasets = summarizeFormalResults({
    datasets: history.plan.datasets.map((dataset, index) => ({
      ...dataset,
      actualOrderCount: history.datasets[index].source.actualOrderCount,
      proof: history.datasets[index],
    })),
    attempts: history.attempts,
    evidence: history.evidence,
  });
  return {
    identity: history.identity,
    status: history.status,
    evidence: history.evidence,
    startedAt: history.startedAt,
    completedAt: history.completedAt,
    observedRecords: history.observedRecords,
    tailBytes: history.tailBytes,
    counts: history.counts,
    byRole: history.byRole,
    provider: history.plan.provider,
    algorithm: history.plan.algorithm,
    algorithmVersion: history.plan.algorithmVersion,
    timer: history.environment.timer,
    git: history.environment.git,
    datasets,
    evaluation: summarizeEvaluation(datasets),
    failedAttempts: history.attempts.filter(({ status }) => status === "failed").map((attempt) => ({
      datasetId: attempt.datasetId,
      runOrdinal: attempt.runOrdinal,
      runRole: attempt.runRole,
      status: attempt.status,
      reason: attempt.reason,
      elapsedMs: attempt.elapsedMs,
      baselineM: attempt.result?.baseline.totalDistanceM ?? null,
      hybridM: attempt.result?.hybrid.totalDistanceM ?? null,
      distanceSavedM: attempt.result?.distanceSavedM ?? null,
      improvementPercentage: attempt.result?.improvementPercentage ?? null,
      routeValid: attempt.result?.routeValid ?? null,
    })),
  };
}

export type LocalArtifactResults = ReturnType<typeof analyzeLocalArtifact>;
