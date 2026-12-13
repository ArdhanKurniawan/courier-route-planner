import { formalBenchmarkPlan } from "@/lib/validation/formal-benchmark-plan";
import { formalHistoryDetailResponse, type FormalHistoryDetail } from "@/lib/validation/formal-history";

const columns = [
  "batch_id", "environment_ref", "batch_status", "dataset_id", "dataset_role",
  "run_ordinal", "run_role", "status", "reason", "evidence", "actual_order_count",
  "benchmark_case_id", "distance_matrix_id", "input_hash", "matrix_hash", "provider", "profile",
  "matrix_generated_at", "algorithm_version", "timing_kind", "baseline_nn_m", "hybrid_m",
  "saved_m", "improvement_percent", "elapsed_ms", "route_valid", "provider_attribution",
  "road_data_attribution",
] as const;

const providerAttributions = {
  "just-routing": "Distance matrix data was obtained using the JustRouting API (https://justrouting.tech).",
  "osrm-plus": "Distance matrix data was obtained using OSRMPlus (https://osrmplus.com).",
};
const roadDataAttribution = "© OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)";
const formulaPrefix = /^[\p{White_Space}\p{Cc}\p{Cf}]*[=+@\t\r\n-]/u;

type CsvCell = string | number | boolean | null;
type Attempt = FormalHistoryDetail["attempts"][number];

export function encodeFormalCsvCell(value: CsvCell) {
  if (value === null) return "";
  if (typeof value !== "string") return String(value);
  // Check compatibility forms such as full-width signs without rewriting the cell itself.
  const text = formulaPrefix.test(value.normalize("NFKC")) ? "'" + value : value;
  return /[",\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function invalidDetail(): never {
  throw new Error("INVALID_FORMAL_HISTORY_DETAIL");
}

function hasValidOutcome({ status, reason, elapsedMs, result }: Attempt) {
  if (result) {
    // Match the artifact's arithmetic invariants while exporting the projected values unchanged.
    const baseline = result.baseline.totalDistanceM;
    const saved = baseline - result.hybrid.totalDistanceM;
    if (result.distanceSavedM !== saved ||
        result.improvementPercentage !== (baseline === 0 ? null : saved / baseline * 100)) return false;
  }
  const noMetrics = elapsedMs === null && result === null;
  switch (status) {
    case "unknown":
    case "unexecuted":
      return reason === null && noMetrics;
    case "incomplete":
      return reason === "INTERRUPTED" && noMetrics;
    case "succeeded":
      return reason === null && elapsedMs !== null && result !== null;
    case "failed":
      switch (reason) {
        case "SOLVER_FAILED": return result === null;
        case "INVALID_TIMING": return noMetrics;
        case "INVALID_RESULT": return elapsedMs !== null && result === null;
        case "DETERMINISM_MISMATCH": return elapsedMs !== null && result !== null;
        default: return false;
      }
  }
}

function datasetsById(datasets: FormalHistoryDetail["datasets"]) {
  for (const field of ["datasetId", "benchmarkCaseId", "distanceMatrixId", "inputHash"] as const) {
    if (new Set(datasets.map((dataset) => dataset[field])).size !== datasets.length) invalidDetail();
  }
  return new Map(datasets.map((dataset) => [dataset.datasetId, dataset]));
}

function verifySlotOrder({ attempts, datasets }: FormalHistoryDetail) {
  // The verified plan schedules equal blocks, pilot first, then warm-up before measured in each block.
  const slotsPerDataset = attempts.length / datasets.length;
  if (!Number.isInteger(slotsPerDataset)) invalidDetail();
  const warmups = attempts.slice(0, slotsPerDataset).findIndex(({ runRole }) => runRole === "measured");
  const limits = formalBenchmarkPlan.unwrap().shape;
  if (!limits.warmups.safeParse(warmups).success ||
      !limits.repetitions.safeParse(slotsPerDataset - warmups).success) invalidDetail();

  const scheduledDatasets = [
    ...datasets.filter(({ role }) => role === "pilot"),
    ...datasets.filter(({ role }) => role === "evaluation"),
  ];
  for (const [index, attempt] of attempts.entries()) {
    const dataset = scheduledDatasets[Math.floor(index / slotsPerDataset)];
    const role = index % slotsPerDataset < warmups ? "warm-up" : "measured";
    if (attempt.runOrdinal !== index + 1 || attempt.datasetId !== dataset.datasetId ||
        attempt.runRole !== role) invalidDetail();
  }
}

function attemptRows(detail: FormalHistoryDetail) {
  const { attempts, counts, identity, status } = detail;
  const datasets = datasetsById(detail.datasets);
  let succeeded = 0;
  let failed = 0;
  let onlyUnexecutedRemain = false;
  const rows = attempts.map((attempt) => {
    const dataset = datasets.get(attempt.datasetId);
    if (!dataset || !hasValidOutcome(attempt) ||
        (onlyUnexecutedRemain && attempt.status !== "unexecuted") ||
        (attempt.status === "unknown" && status !== "partial")) invalidDetail();

    if (attempt.status === "succeeded") succeeded++;
    else if (attempt.status === "failed") failed++;
    else onlyUnexecutedRemain = true;

    const { result } = attempt;
    const cells: CsvCell[] = [
      identity.batchId, identity.environmentRef, status, dataset.datasetId, dataset.role,
      attempt.runOrdinal, attempt.runRole, attempt.status, attempt.reason, detail.evidence,
      dataset.actualOrderCount, dataset.benchmarkCaseId, dataset.distanceMatrixId, dataset.inputHash,
      dataset.matrixHash, detail.provider, detail.profile, dataset.matrixGeneratedAt,
      detail.algorithmVersion, detail.timingKind, result?.baseline.totalDistanceM ?? null,
      result?.hybrid.totalDistanceM ?? null, result?.distanceSavedM ?? null,
      result?.improvementPercentage ?? null, attempt.elapsedMs, result?.routeValid ?? null,
      providerAttributions[detail.provider], roadDataAttribution,
    ];
    return cells.map(encodeFormalCsvCell).join(",");
  });

  const actual = succeeded + failed;
  const incomplete = attempts.length - actual;
  if (counts.planned !== attempts.length ||
      counts.actual !== actual || counts.succeeded !== succeeded || counts.failed !== failed ||
      counts.incomplete !== incomplete || (status === "complete" && incomplete !== 0) ||
      (status === "interrupted" && incomplete === 0) ||
      (status === "partial") !== (detail.completedAt === null)) invalidDetail();
  return rows;
}

export function exportFormalAttemptsCsv(input: unknown) {
  const parsed = formalHistoryDetailResponse.safeParse({ data: input });
  if (!parsed.success) return invalidDetail();
  const { data } = parsed.data;
  verifySlotOrder(data);
  const rows = attemptRows(data);
  const batch = data.identity.batchId.replace(/[^A-Za-z0-9_-]/gu, "-");
  return {
    filename: `formal-attempts-${batch}-${data.identity.environmentRef}.csv`,
    csv: [columns.join(","), ...rows, ""].join("\r\n"),
  };
}
