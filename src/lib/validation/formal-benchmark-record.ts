import { z } from "zod";
import { depotId } from "@/lib/validation/depot";
import { formalAttemptLimit, formalBenchmarkPlan, formalDatasetLimit, formalLabel, formalPointLimit } from "./formal-benchmark-plan";

const timestamp = z.iso.datetime({ precision: 3 });
const sha256 = z.string().regex(/^[a-f0-9]{64}$/u);
const gitSha = z.string().regex(/^[a-f0-9]{40}$/u);
const count = z.number().int().min(0).max(formalAttemptLimit);
const nodeIndex = z.number().int().min(0).max(formalPointLimit - 1);
const orderCount = z.number().int().min(1).max(formalPointLimit - 1);
const provider = z.enum(["just-routing", "osrm-plus"]);
const metadata = z.string().min(1).max(200);
const meters = z.number().finite().nonnegative();
const minimumSeed = BigInt("-9223372036854775808");
const maximumSeed = BigInt("9223372036854775807");

const common = {
  version: z.literal("formal-benchmark-record/v1"),
  batchId: formalLabel,
  environmentRef: z.uuidv4().refine((value) => value === value.toLowerCase()),
};
const slotFields = {
  datasetId: formalLabel,
  datasetRole: z.enum(["pilot", "evaluation"]),
  runRole: z.enum(["warm-up", "measured"]),
  runOrdinal: count.min(1),
  roleOrdinal: count.min(1).max(100),
  attemptOrdinal: z.literal(1),
};
const slot = z.strictObject(slotFields);
const attemptIdentity = {
  ...common,
  ...slotFields,
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  inputHash: sha256,
  matrixHash: sha256,
  actualProvider: provider,
  profile: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/u),
  algorithm: z.literal("NN_2OPT"),
  algorithmVersion: z.literal("nn-two-opt/v1"),
  startedAt: timestamp,
};

const datasetEvidence = z.strictObject({
  datasetId: formalLabel,
  endpoint: z.enum(["https://api.justrouting.tech/", "https://api.osrmplus.com/"]),
  unit: z.literal("meter"),
  directed: z.literal(true),
  version: z.literal("distance-matrix/v1"),
  provenance: z.strictObject({
    generatedAt: timestamp,
    apiVersion: z.literal("v1"),
    actualProvider: provider,
    generationMode: z.literal("research"),
    dataVersion: metadata.nullable(),
    softwareVersion: metadata.nullable(),
    networkExtract: metadata.nullable(),
    codeRevision: gitSha.nullable(),
  }),
  zeroPairs: z.array(z.strictObject({ from: nodeIndex, to: nodeIndex })).max(formalPointLimit * (formalPointLimit - 1)),
  source: z.strictObject({
    benchmarkInputVersion: z.literal("benchmark-case-input/v1"),
    frozenAt: z.iso.datetime(),
    actualOrderCount: orderCount,
    configuredCustomerCount: z.number().int().min(0).max(2_147_483_647),
    generationSeed: z.string().refine((value) => {
      if (!/^(?:0|-?[1-9]\d{0,18})$/u.test(value)) return false;
      const seed = BigInt(value);
      return seed >= minimumSeed && seed <= maximumSeed;
    }).nullable(),
    generatorVersion: z.string().min(1).max(64).nullable(),
  }),
});
const environment = z.strictObject({
  os: z.strictObject({ platform: metadata, release: metadata, arch: metadata }),
  cpuModels: z.array(metadata).max(128),
  logicalCpuCount: z.number().int().positive().nullable(),
  ramBytes: z.number().int().nonnegative(),
  runtime: z.literal("Node.js"),
  nodeVersion: z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[0-9A-Za-z.-]{1,40})?$/u),
  git: z.strictObject({ commit: gitSha, dirty: z.boolean() }).nullable(),
  timer: z.discriminatedUnion("source", [
    z.strictObject({ source: z.literal("performance.now"), unit: z.literal("millisecond"), monotonic: z.literal(true), effectiveResolutionMs: z.null() }),
    z.strictObject({ source: z.literal("injected"), unit: z.literal("millisecond"), monotonic: z.null(), effectiveResolutionMs: z.null() }),
  ]),
});
export const formalBatchRecord = z.strictObject({
  ...common,
  type: z.literal("batch"),
  startedAt: timestamp,
  plan: formalBenchmarkPlan,
  schedule: z.array(slot).min(1).max(formalAttemptLimit),
  environment,
  datasets: z.array(datasetEvidence).min(1).max(formalDatasetLimit),
});

const tour = z.strictObject({
  route: z.array(nodeIndex).min(3).max(formalPointLimit + 1),
  totalDistanceM: meters,
});
const result = z.strictObject({
  baseline: tour,
  hybrid: tour,
  customerCount: orderCount,
  distanceSavedM: meters,
  improvementPercentage: z.number().min(0).max(100).nullable(),
  routeValid: z.literal(true),
  twoOptPasses: z.number().int().nonnegative(),
  acceptedImprovements: z.number().int().nonnegative(),
});
const attemptStart = z.strictObject({ ...attemptIdentity, type: z.literal("attempt-start") });
const attempt = z.strictObject({
  ...attemptIdentity,
  type: z.literal("attempt"),
  completedAt: timestamp,
  status: z.enum(["succeeded", "failed", "incomplete"]),
  reason: z.enum(["SOLVER_FAILED", "INVALID_TIMING", "INVALID_RESULT", "DETERMINISM_MISMATCH", "INTERRUPTED"]).nullable(),
  elapsedMs: meters.nullable(),
  result: result.nullable(),
}).refine(({ status, reason, elapsedMs, result }) => {
  if (status === "succeeded") return reason === null && elapsedMs !== null && result !== null;
  if (status === "incomplete") return reason === "INTERRUPTED" && elapsedMs === null && result === null;
  switch (reason) {
    case "SOLVER_FAILED": return result === null;
    case "INVALID_TIMING": return elapsedMs === null && result === null;
    case "INVALID_RESULT": return elapsedMs !== null && result === null;
    case "DETERMINISM_MISMATCH": return elapsedMs !== null && result !== null;
    default: return false;
  }
});
const counts = z.strictObject({ planned: count, actual: count, succeeded: count, failed: count, incomplete: count });
const roleCounts = z.strictObject({ "warm-up": counts, measured: counts });
const summary = z.strictObject({
  ...common,
  type: z.literal("summary"),
  status: z.enum(["complete", "interrupted"]),
  completedAt: timestamp,
  counts,
  byRole: z.strictObject({ pilot: roleCounts, evaluation: roleCounts }),
});

export const formalRecordSchema = z.discriminatedUnion("type", [formalBatchRecord, attemptStart, attempt, summary]);
export type FormalArtifactRecord = z.output<typeof formalRecordSchema>;
export type FormalArtifactHeader = z.output<typeof formalBatchRecord>;
export type FormalArtifactAttempt = z.output<typeof attempt>;
export type FormalArtifactCounts = z.output<typeof counts>;
