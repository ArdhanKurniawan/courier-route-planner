import type { FormalHistoryDetail } from "@/lib/validation/formal-history";

type Attempt = FormalHistoryDetail["attempts"][number];

function attemptCounts(attempts: readonly Attempt[]) {
  const counts = { succeeded: 0, failed: 0, incomplete: 0, unknown: 0, unexecuted: 0 };
  for (const { status } of attempts) counts[status]++;
  const { succeeded, failed, incomplete: interrupted, unknown, unexecuted } = counts;

  return {
    planned: attempts.length,
    actual: succeeded + failed,
    succeeded,
    failed,
    incomplete: interrupted + unknown + unexecuted,
    interrupted,
    unknown,
    unexecuted,
  };
}

export function arithmeticMean(values: readonly (number | null | undefined)[]) {
  let sampleCount = 0;
  let mean = 0;
  for (const value of values) {
    if (value === null || value === undefined) continue;
    sampleCount++;
    mean += (value - mean) / sampleCount;
  }
  return { mean: sampleCount === 0 ? null : mean, sampleCount };
}

function measuredMetrics(succeeded: readonly Attempt[]) {
  return {
    baselineDistanceM: arithmeticMean(succeeded.map(({ result }) => result?.baseline.totalDistanceM)),
    hybridDistanceM: arithmeticMean(succeeded.map(({ result }) => result?.hybrid.totalDistanceM)),
    distanceSavedM: arithmeticMean(succeeded.map(({ result }) => result?.distanceSavedM)),
    improvementPercentage: arithmeticMean(succeeded.map(({ result }) =>
      result?.baseline.totalDistanceM === 0 ? null : result?.improvementPercentage)),
    elapsedMs: arithmeticMean(succeeded.map(({ elapsedMs }) => elapsedMs)),
  };
}

export function summarizeFormalResults<
  Dataset extends { datasetId: string },
  Evidence extends FormalHistoryDetail["evidence"] | "preliminary",
>({ datasets, attempts, evidence }: {
  datasets: readonly Dataset[];
  attempts: readonly Attempt[];
  evidence: Evidence;
}) {
  const byDataset = new Map<string, Record<Attempt["runRole"], Attempt[]>>();
  for (const attempt of attempts) {
    const roles = byDataset.get(attempt.datasetId) ?? { "warm-up": [], measured: [] };
    roles[attempt.runRole].push(attempt);
    byDataset.set(attempt.datasetId, roles);
  }

  return datasets.map((dataset) => {
    const roles = byDataset.get(dataset.datasetId);
    const measured = roles?.measured ?? [];
    const succeeded = measured.filter(({ status }) => status === "succeeded");
    return {
      dataset,
      evidence,
      warmup: attemptCounts(roles?.["warm-up"] ?? []),
      measured: attemptCounts(measured),
      verifiedMeasuredRoutes: succeeded.filter(({ result }) => result?.routeValid === true).length,
      metrics: measuredMetrics(succeeded),
    };
  });
}
