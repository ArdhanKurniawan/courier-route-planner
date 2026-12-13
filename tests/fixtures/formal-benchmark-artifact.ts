import { prepareFormalBenchmark, type FormalBenchmarkRecord } from "@/application/optimization/formal-benchmark-runner";
import { buildDistanceMatrixSnapshot } from "@/domain/distance-matrix";
import { frozenOptimizationFixture } from "./frozen-optimization";

const fixture = frozenOptimizationFixture();

export async function artifact({ interrupt = false, timingFailure = false, zero = false } = {}) {
  const records: FormalBenchmarkRecord[] = [];
  const { archived, matrix: stored } = fixture;
  const { id, requestId, benchmarkCaseId, matrixHash, comparisonEligible, zeroPairs, ...content } = stored;
  const snapshot = zero
    ? buildDistanceMatrixSnapshot({ ...content, matrix: content.matrix.map((row) => row.map(() => 0)) })
    : { ...content, matrixHash, comparisonEligible, zeroPairs };
  const matrix = { ...snapshot, id, requestId, benchmarkCaseId };
  const plan = {
    version: "formal-benchmark-plan/v1",
    batchId: "unit-only",
    algorithm: "NN_2OPT",
    algorithmVersion: "nn-two-opt/v1",
    provider: { id: "just-routing", profile: "driving", options: matrix.options },
    warmups: 1,
    repetitions: 2,
    datasets: [{
      datasetId: "sample", role: "evaluation", benchmarkCaseId: matrix.benchmarkCaseId,
      distanceMatrixId: matrix.id, inputHash: matrix.inputHash, matrixHash: matrix.matrixHash,
      nodeOrder: matrix.nodeOrder.map(({ index, kind, id }) => ({ index, kind, id })),
    }],
  };
  const controller = new AbortController();
  await prepareFormalBenchmark({ plan, snapshots: [{ datasetId: "sample", benchmarkCase: archived, distanceMatrix: matrix }] }).run({
    now: () => timingFailure ? NaN : 1,
    signal: controller.signal,
    write(record) {
      records.push(record);
      if (interrupt && record.type === "attempt-start" && record.runOrdinal === 2) controller.abort();
    },
  });
  return records;
}
