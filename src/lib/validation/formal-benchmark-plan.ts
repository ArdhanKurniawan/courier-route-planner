import { z } from "zod";
import { depotId } from "@/lib/validation/depot";

export const formalPointLimit = 51;
export const formalDatasetLimit = 64;
export const formalAttemptLimit = 2_000;
export const formalLabel = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u);
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const datasetRoles = ["pilot", "evaluation"] as const;
const nodeIdentity = z.strictObject({
  index: z.number().int().min(0).max(formalPointLimit - 1),
  kind: z.enum(["depot", "order"]),
  id: depotId,
}).readonly();
const dataset = z.strictObject({
  datasetId: formalLabel,
  role: z.enum(datasetRoles),
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  inputHash: hash,
  matrixHash: hash,
  nodeOrder: z.array(nodeIdentity).min(2).max(formalPointLimit).readonly(),
}).readonly();
export const formalBenchmarkPlan = z.strictObject({
  version: z.literal("formal-benchmark-plan/v1"),
  batchId: formalLabel,
  algorithm: z.literal("NN_2OPT"),
  algorithmVersion: z.literal("nn-two-opt/v1"),
  provider: z.strictObject({
    id: z.enum(["just-routing", "osrm-plus"]),
    profile: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/u),
    options: z.strictObject({
      annotations: z.literal("distance"),
      generateHints: z.literal(false),
      snapRadiusM: z.number().finite().positive(),
    }).readonly(),
  }).readonly(),
  warmups: z.number().int().min(0).max(100),
  repetitions: z.number().int().min(1).max(100),
  machineConditions: z.string().trim().min(1).max(500).optional(),
  datasets: z.array(dataset).min(1).max(formalDatasetLimit).readonly(),
}).readonly();
export type FormalBenchmarkPlan = z.output<typeof formalBenchmarkPlan>;
export type FormalBenchmarkDataset = z.output<typeof dataset>;
type DatasetRole = FormalBenchmarkDataset["role"];
export type FormalRunRole = "warm-up" | "measured";
export type FormalAttemptSlot = Readonly<{
  datasetId: string;
  datasetRole: DatasetRole;
  runRole: FormalRunRole;
  runOrdinal: number;
  roleOrdinal: number;
  attemptOrdinal: 1;
}>;

export class FormalBenchmarkPlanError extends Error {
  constructor(readonly code: "INVALID_PLAN" | "SNAPSHOT_MISMATCH" | "PROVIDER_MISMATCH") {
    super(code);
    this.name = "FormalBenchmarkPlanError";
  }
}

export function buildFormalBenchmarkSchedule(plan: FormalBenchmarkPlan) {
  const count = plan.datasets.length;
  if (
    count * (plan.warmups + plan.repetitions) > formalAttemptLimit ||
    new Set(plan.datasets.map(({ datasetId }) => datasetId)).size !== count ||
    new Set(plan.datasets.map(({ benchmarkCaseId }) => benchmarkCaseId)).size !== count ||
    new Set(plan.datasets.map(({ distanceMatrixId }) => distanceMatrixId)).size !== count ||
    new Set(plan.datasets.map(({ inputHash }) => inputHash)).size !== count
  ) throw new FormalBenchmarkPlanError("INVALID_PLAN");

  const schedule: FormalAttemptSlot[] = [];
  for (const role of datasetRoles) {
    for (const item of plan.datasets.filter((item) => item.role === role)) {
      for (const [runRole, count] of [["warm-up", plan.warmups], ["measured", plan.repetitions]] as const) {
        for (let index = 0; index < count; index++) {
          schedule.push(Object.freeze({
            datasetId: item.datasetId,
            datasetRole: item.role,
            runRole,
            runOrdinal: schedule.length + 1,
            roleOrdinal: index + 1,
            attemptOrdinal: 1,
          }));
        }
      }
    }
  }
  return Object.freeze(schedule);
}
