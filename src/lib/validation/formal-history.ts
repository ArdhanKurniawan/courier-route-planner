import { z } from "zod";
import { depotId } from "./depot";
import { formalAttemptLimit, formalBenchmarkPlan, formalDatasetLimit, formalLabel, formalPointLimit } from "./formal-benchmark-plan";

export const formalHistoryListLimit = 25;
export const formalHistoryDetailLimits = Object.freeze({
  artifactBytes: 5 * 1024 * 1024,
  chunks: 40,
  sqlTimeoutMs: 20_000,
  responseBytes: 1024 * 1024,
});

const count = z.number().int().min(0).max(formalAttemptLimit);
const timestamp = z.iso.datetime({ precision: 3 });
export const formalHistoryIdentity = z.strictObject({
  batchId: formalLabel,
  environmentRef: z.uuidv4().refine((value) => value === value.toLowerCase()),
});
const historyHeader = z.strictObject({
  identity: formalHistoryIdentity,
  status: z.enum(["complete", "partial", "interrupted"]),
  evidence: z.literal("preliminary"),
  counts: z.strictObject({
    planned: count.min(1),
    actual: count,
    succeeded: count,
    failed: count,
    incomplete: count,
  }),
  startedAt: timestamp,
  completedAt: timestamp.nullable(),
});

export type FormalHistoryHeader = z.infer<typeof historyHeader>;
export const formalHistoryListResponse = z.strictObject({
  data: z.array(historyHeader).max(formalHistoryListLimit),
}).refine(({ data }) =>
  new Set(data.map(({ identity }) => `${identity.batchId}:${identity.environmentRef}`)).size === data.length,
  "Duplicate formal execution identity.",
);

const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const nonnegative = z.number().finite().nonnegative();
const routeMetrics = z.strictObject({ totalDistanceM: nonnegative });
const detailAttempt = z.strictObject({
  datasetId: formalLabel,
  runOrdinal: count.min(1),
  runRole: z.enum(["warm-up", "measured"]),
  status: z.enum(["succeeded", "failed", "incomplete", "unknown", "unexecuted"]),
  reason: z.enum(["SOLVER_FAILED", "INVALID_TIMING", "INVALID_RESULT", "DETERMINISM_MISMATCH", "INTERRUPTED"]).nullable(),
  elapsedMs: nonnegative.nullable(),
  result: z.strictObject({
    baseline: routeMetrics,
    hybrid: routeMetrics,
    distanceSavedM: nonnegative,
    improvementPercentage: z.number().min(0).max(100).nullable(),
    routeValid: z.literal(true),
  }).nullable(),
});
const detailDataset = z.strictObject({
  datasetId: formalLabel,
  role: z.enum(["pilot", "evaluation"]),
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  inputHash: digest,
  matrixHash: digest,
  actualOrderCount: z.number().int().min(1).max(formalPointLimit - 1),
  matrixGeneratedAt: timestamp,
});
const historyDetail = historyHeader.extend({
  evidence: z.literal("snapshot-and-routes-verified"),
  provider: z.enum(["just-routing", "osrm-plus"]),
  profile: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/u),
  algorithmVersion: formalBenchmarkPlan.unwrap().shape.algorithmVersion,
  timingKind: z.enum(["performance.now", "injected"]),
  datasets: z.array(detailDataset).min(1).max(formalDatasetLimit),
  attempts: z.array(detailAttempt).min(1).max(formalAttemptLimit),
});
export type FormalHistoryDetail = z.infer<typeof historyDetail>;
export const formalHistoryDetailResponse = z.strictObject({ data: historyDetail });
