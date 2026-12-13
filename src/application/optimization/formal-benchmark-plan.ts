import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { buildBenchmarkInput } from "@/domain/benchmark-input";
import { restoreDistanceMatrixSnapshot } from "@/domain/distance-matrix";
import { matrixRequestId } from "@/lib/validation/distance-matrix";
import {
  buildFormalBenchmarkSchedule,
  formalBenchmarkPlan,
  formalDatasetLimit,
  formalLabel,
  FormalBenchmarkPlanError,
  type FormalBenchmarkDataset,
  type FormalBenchmarkPlan,
} from "@/lib/validation/formal-benchmark-plan";

export { FormalBenchmarkPlanError } from "@/lib/validation/formal-benchmark-plan";
export type { FormalAttemptSlot } from "@/lib/validation/formal-benchmark-plan";

const snapshotEntry = z.strictObject({
  datasetId: formalLabel,
  benchmarkCase: z.record(z.string(), z.unknown()),
  distanceMatrix: z.record(z.string(), z.unknown()),
});
const bundleSchema = z.strictObject({
  plan: formalBenchmarkPlan,
  snapshots: z.array(snapshotEntry).min(1).max(formalDatasetLimit),
});

function verifyDataset(
  item: FormalBenchmarkDataset,
  snapshot: z.output<typeof snapshotEntry>,
  provider: FormalBenchmarkPlan["provider"],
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

export function verifyFormalBenchmarkBundle(raw: unknown) {
  const parsed = bundleSchema.safeParse(raw);
  if (!parsed.success) throw new FormalBenchmarkPlanError("INVALID_PLAN");
  const { plan, snapshots } = parsed.data;
  const datasetCount = plan.datasets.length;
  const byId = new Map(snapshots.map((entry) => [entry.datasetId, entry]));
  if (datasetCount !== snapshots.length || datasetCount !== byId.size)
    throw new FormalBenchmarkPlanError("INVALID_PLAN");
  const schedule = buildFormalBenchmarkSchedule(plan);

  const datasets = plan.datasets.map((item) => {
    const snapshot = byId.get(item.datasetId);
    if (!snapshot) throw new FormalBenchmarkPlanError("SNAPSHOT_MISMATCH");
    return verifyDataset(item, snapshot, plan.provider);
  });
  return { plan, datasets, schedule };
}

export function formalDatasetEvidence({ matrix, source }: ReturnType<typeof verifyDataset>) {
  const { endpoint, unit, directed, version, provenance, zeroPairs } = matrix;
  return { endpoint, unit, directed, version, provenance, zeroPairs, source };
}
