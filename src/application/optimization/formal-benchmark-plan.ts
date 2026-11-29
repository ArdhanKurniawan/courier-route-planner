import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { buildBenchmarkInput } from "@/domain/benchmark-input";
import {
  distanceMatrixPointLimit,
  matrixProviderId,
  restoreDistanceMatrixSnapshot,
} from "@/domain/distance-matrix";
import { depotId } from "@/lib/validation/depot";
import { matrixRequestId } from "@/lib/validation/distance-matrix";
import {
  optimizationAlgorithm,
  optimizationAlgorithmVersion,
} from "@/lib/validation/optimization-result";

const datasetLimit = 64;
const attemptLimit = 2_000;
const label = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u);
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const datasetRoles = ["pilot", "evaluation"] as const;
const nodeIdentity = z.strictObject({
  index: z.number().int().min(0).max(distanceMatrixPointLimit - 1),
  kind: z.enum(["depot", "order"]),
  id: depotId,
}).readonly();
const dataset = z.strictObject({
  datasetId: label,
  role: z.enum(datasetRoles),
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  inputHash: hash,
  matrixHash: hash,
  nodeOrder: z.array(nodeIdentity).min(2).max(distanceMatrixPointLimit).readonly(),
}).readonly();
const planSchema = z.strictObject({
  version: z.literal("formal-benchmark-plan/v1"),
  batchId: label,
  algorithm: z.literal(optimizationAlgorithm),
  algorithmVersion: z.literal(optimizationAlgorithmVersion),
  provider: z.strictObject({
    id: matrixProviderId,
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
  datasets: z.array(dataset).min(1).max(datasetLimit).readonly(),
}).readonly();
const snapshotEntry = z.strictObject({
  datasetId: label,
  benchmarkCase: z.record(z.string(), z.unknown()),
  distanceMatrix: z.record(z.string(), z.unknown()),
});
const bundleSchema = z.strictObject({
  plan: planSchema,
  snapshots: z.array(snapshotEntry).min(1).max(datasetLimit),
});

type Plan = z.output<typeof planSchema>;
type Dataset = z.output<typeof dataset>;
type DatasetRole = Dataset["role"];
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

function verifyDataset(
  item: Dataset,
  snapshot: z.output<typeof snapshotEntry>,
  provider: Plan["provider"],
) {
  const { benchmarkCase, distanceMatrix } = snapshot;
  const { id, benchmarkCaseId, requestId, matrixHash, zeroPairs, comparisonEligible, ...matrixContent } = distanceMatrix;
  let matrix;
  let source;
  try {
    const { nodes, scenario, configuredCustomerCount, provenance } = benchmarkCase;
    if (!Array.isArray(nodes) || nodes.length !== item.nodeOrder.length) throw new Error();
    const [depot, ...orders] = nodes;
    const archived = buildBenchmarkInput({
      scenario: { ...(scenario as object), customerCount: configuredCustomerCount },
      depot,
      orders,
      provenance,
    });
    source = Object.freeze({
      benchmarkInputVersion: archived.version,
      frozenAt: archived.provenance.frozenAt,
      actualOrderCount: archived.actualOrderCount,
      configuredCustomerCount: archived.configuredCustomerCount,
      generationSeed: archived.scenario.generationSeed,
      generatorVersion: archived.scenario.generatorVersion,
    });
    matrix = restoreDistanceMatrixSnapshot(matrixContent, item.matrixHash);
    const nodesWithCoordinates = archived.nodes.map(({ index, kind, id, latitude, longitude }) => ({
      index, kind, id, latitude, longitude,
    }));
    const nodeOrder = matrix.nodeOrder.map(({ index, kind, id }) => ({ index, kind, id }));
    if (
      !isDeepStrictEqual(archived, benchmarkCase) ||
      archived.provenance.benchmarkCaseId !== item.benchmarkCaseId ||
      !archived.provenance.frozenAt ||
      archived.inputHash !== item.inputHash ||
      matrix.inputHash !== item.inputHash ||
      matrixHash !== item.matrixHash ||
      benchmarkCaseId !== item.benchmarkCaseId ||
      id !== item.distanceMatrixId ||
      !matrixRequestId.safeParse(requestId).success ||
      !isDeepStrictEqual(zeroPairs, matrix.zeroPairs) ||
      comparisonEligible !== matrix.comparisonEligible ||
      !isDeepStrictEqual(nodeOrder, item.nodeOrder) ||
      !isDeepStrictEqual(matrix.nodeOrder, nodesWithCoordinates)
    ) throw new Error();
  } catch {
    throw new FormalBenchmarkPlanError("SNAPSHOT_MISMATCH");
  }
  if (
    matrix.provenance.generationMode !== "research" ||
    matrix.provenance.actualProvider !== provider.id ||
    matrix.profile !== provider.profile ||
    !isDeepStrictEqual(matrix.options, provider.options)
  ) throw new FormalBenchmarkPlanError("PROVIDER_MISMATCH");
  return Object.freeze({ item, matrix, source });
}

function makeSchedule(plan: Plan) {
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

export function verifyFormalBenchmarkBundle(raw: unknown) {
  const parsed = bundleSchema.safeParse(raw);
  if (!parsed.success) throw new FormalBenchmarkPlanError("INVALID_PLAN");
  const { plan, snapshots } = parsed.data;
  const datasetCount = plan.datasets.length;
  const byId = new Map(snapshots.map((entry) => [entry.datasetId, entry]));
  if (
    datasetCount !== snapshots.length || datasetCount !== byId.size ||
    datasetCount * (plan.warmups + plan.repetitions) > attemptLimit ||
    new Set(plan.datasets.map(({ datasetId }) => datasetId)).size !== datasetCount ||
    new Set(plan.datasets.map(({ benchmarkCaseId }) => benchmarkCaseId)).size !== datasetCount ||
    new Set(plan.datasets.map(({ distanceMatrixId }) => distanceMatrixId)).size !== datasetCount ||
    new Set(plan.datasets.map(({ inputHash }) => inputHash)).size !== datasetCount
  ) throw new FormalBenchmarkPlanError("INVALID_PLAN");

  const datasets = plan.datasets.map((item) => {
    const snapshot = byId.get(item.datasetId);
    if (!snapshot) throw new FormalBenchmarkPlanError("SNAPSHOT_MISMATCH");
    return verifyDataset(item, snapshot, plan.provider);
  });
  return { plan, datasets, schedule: makeSchedule(plan) };
}
