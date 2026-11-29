import { randomUUID } from "node:crypto";
import { arch, cpus, platform, release, totalmem } from "node:os";
import { performance } from "node:perf_hooks";
import { setImmediate } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { nearestNeighbor, nearestNeighborTwoOpt } from "@/domain/nn-two-opt";
import { validateRouteResult, type DistanceMatrix } from "@/domain/route-validator";
import { verifyFormalBenchmarkBundle, type FormalAttemptSlot } from "./formal-benchmark-plan";

const outputVersion = "formal-benchmark-record/v1";
type VerifiedBundle = ReturnType<typeof verifyFormalBenchmarkBundle>;
type VerifiedDataset = VerifiedBundle["datasets"][number];
type GitState = Readonly<{ commit: string; dirty: boolean }>;
type Failure = "SOLVER_FAILED" | "INVALID_TIMING" | "INVALID_RESULT" | "DETERMINISM_MISMATCH";

function environment(git: GitState | undefined, injectedClock: boolean) {
  const processors = cpus();
  return Object.freeze({
    os: Object.freeze({ platform: platform(), release: release(), arch: arch() }),
    cpuModels: Object.freeze([...new Set(processors.map(({ model }) => model))]),
    logicalCpuCount: processors.length || null,
    ramBytes: totalmem(),
    runtime: "Node.js",
    nodeVersion: process.versions.node,
    git: git && /^[0-9a-f]{40}$/u.test(git.commit) && typeof git.dirty === "boolean"
      ? Object.freeze({ commit: git.commit, dirty: git.dirty })
      : null,
    timer: Object.freeze({
      source: injectedClock ? "injected" : "performance.now",
      unit: "millisecond",
      monotonic: injectedClock ? null : true,
      effectiveResolutionMs: null,
    }),
  });
}

function sampleTime(now: () => number) {
  try {
    return now();
  } catch {
    return NaN;
  }
}

function measureSolver(matrix: DistanceMatrix, now: () => number) {
  let hybrid: ReturnType<typeof nearestNeighborTwoOpt> | undefined;
  const start = sampleTime(now);
  try {
    hybrid = nearestNeighborTwoOpt(matrix);
  } catch {
    // Keep the timing boundary even when the solver throws.
  }
  const duration = sampleTime(now) - start;
  const elapsedMs = Number.isFinite(duration) && duration >= 0 ? duration : null;
  return { hybrid, elapsedMs };
}

function verifyResult(matrix: DistanceMatrix, hybrid: ReturnType<typeof nearestNeighborTwoOpt>) {
  const baseline = nearestNeighbor(matrix);
  validateRouteResult(matrix, baseline);
  validateRouteResult(matrix, hybrid);
  const { nnInitialDistanceM, twoOptPasses, acceptedImprovements } = hybrid.diagnostics;
  const distanceSavedM = baseline.totalDistanceM - hybrid.totalDistanceM;
  if (
    hybrid.algorithm !== "NN_2OPT" || nnInitialDistanceM !== baseline.totalDistanceM ||
    distanceSavedM < 0 || !Number.isSafeInteger(acceptedImprovements) ||
    acceptedImprovements < 0 || twoOptPasses !== (matrix.length > 2 ? acceptedImprovements + 1 : 0) ||
    (distanceSavedM > 0) !== (acceptedImprovements > 0)
  ) throw new Error("INVALID_RESULT");
  return Object.freeze({
    baseline: Object.freeze({ route: Object.freeze([...baseline.route]), totalDistanceM: baseline.totalDistanceM }),
    hybrid: Object.freeze({ route: Object.freeze([...hybrid.route]), totalDistanceM: hybrid.totalDistanceM }),
    customerCount: matrix.length - 1,
    distanceSavedM,
    improvementPercentage: baseline.totalDistanceM === 0 ? null : (distanceSavedM / baseline.totalDistanceM) * 100,
    routeValid: true as const,
    twoOptPasses,
    acceptedImprovements,
  });
}

type Result = ReturnType<typeof verifyResult>;
type Outcome = Readonly<
  | { status: "succeeded"; reason: null; elapsedMs: number; result: Result }
  | { status: "failed"; reason: Failure; elapsedMs: number | null; result: Result | null }
  | { status: "incomplete"; reason: "INTERRUPTED"; elapsedMs: null; result: null }
>;

function executeAttempt(matrix: DistanceMatrix, now: () => number, previous?: Result): Outcome {
  const { hybrid, elapsedMs } = measureSolver(matrix, now);
  if (!hybrid) return { status: "failed", reason: "SOLVER_FAILED", elapsedMs, result: null };
  if (elapsedMs === null) return { status: "failed", reason: "INVALID_TIMING", elapsedMs, result: null };
  let result: Result;
  try {
    result = verifyResult(matrix, hybrid);
  } catch {
    return { status: "failed", reason: "INVALID_RESULT", elapsedMs, result: null };
  }
  if (previous && !isDeepStrictEqual(result, previous))
    return { status: "failed", reason: "DETERMINISM_MISMATCH", elapsedMs, result };
  return { status: "succeeded", reason: null, elapsedMs, result };
}

function datasetEvidence({ matrix, source }: VerifiedDataset) {
  const { endpoint, unit, directed, version, provenance, zeroPairs } = matrix;
  return { endpoint, unit, directed, version, provenance, zeroPairs, source };
}

type RecordHeader = Readonly<{
  version: typeof outputVersion;
  batchId: string;
  environmentRef: string;
}>;
type AttemptIdentity = Readonly<FormalAttemptSlot & {
  benchmarkCaseId: string;
  distanceMatrixId: string;
  inputHash: string;
  matrixHash: string;
  actualProvider: VerifiedBundle["plan"]["provider"]["id"];
  profile: string;
  algorithm: VerifiedBundle["plan"]["algorithm"];
  algorithmVersion: VerifiedBundle["plan"]["algorithmVersion"];
  startedAt: string;
}>;
type Counts = { planned: number; actual: number; succeeded: number; failed: number; incomplete: number };
type Summary = RecordHeader & Readonly<{
  type: "summary";
  status: "complete" | "interrupted";
  completedAt: string;
  counts: Readonly<Counts>;
  byRole: Readonly<Record<FormalAttemptSlot["datasetRole"], Readonly<Record<FormalAttemptSlot["runRole"], Readonly<Counts>>>>>;
}>;
export type FormalBenchmarkRecord =
  | (RecordHeader & Readonly<{
    type: "batch";
    startedAt: string;
    plan: VerifiedBundle["plan"];
    schedule: VerifiedBundle["schedule"];
    environment: ReturnType<typeof environment>;
    datasets: readonly Readonly<ReturnType<typeof datasetEvidence> & { datasetId: string }>[];
  }>)
  | (RecordHeader & AttemptIdentity & Readonly<{ type: "attempt-start" }>)
  | (RecordHeader & AttemptIdentity & Outcome & Readonly<{ type: "attempt"; completedAt: string }>)
  | Summary;

type RunOptions = Readonly<{
  write: (record: FormalBenchmarkRecord) => void | Promise<void>;
  signal?: AbortSignal;
  now?: () => number;
  git?: GitState;
}>;

const emptyCounts = (): Counts => ({ planned: 0, actual: 0, succeeded: 0, failed: 0, incomplete: 0 });

export function prepareFormalBenchmark(raw: unknown) {
  const { plan, datasets, schedule } = verifyFormalBenchmarkBundle(raw);
  const byId = new Map(datasets.map((dataset) => [dataset.item.datasetId, dataset]));
  const evidence = Object.freeze(datasets.map((dataset) => Object.freeze({
    datasetId: dataset.item.datasetId,
    ...datasetEvidence(dataset),
  })));
  return Object.freeze({ plan, schedule, async run({ write, signal, now, git }: RunOptions): Promise<Summary> {
    const clock = now ?? (() => performance.now());
    const header = { version: outputVersion, batchId: plan.batchId, environmentRef: randomUUID() } as const;
    const totals = emptyCounts();
    const byRole = {
      pilot: { "warm-up": emptyCounts(), measured: emptyCounts() },
      evaluation: { "warm-up": emptyCounts(), measured: emptyCounts() },
    };
    const firstResult = new Map<string, Result>();
    for (const slot of schedule) byRole[slot.datasetRole][slot.runRole].planned++;
    totals.planned = schedule.length;
    await write(Object.freeze({ ...header, type: "batch", startedAt: new Date().toISOString(), plan, schedule, environment: environment(git, now !== undefined), datasets: evidence }));

    for (const slot of schedule) {
      if (signal?.aborted) break;
      const { matrix, item } = byId.get(slot.datasetId)!;
      const { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash } = item;
      const identity = {
        ...header, ...slot, benchmarkCaseId, distanceMatrixId, inputHash, matrixHash,
        actualProvider: plan.provider.id, profile: matrix.profile,
        algorithm: plan.algorithm, algorithmVersion: plan.algorithmVersion,
        startedAt: new Date().toISOString(),
      };
      await write(Object.freeze({ ...identity, type: "attempt-start" }));
      // Allow externally scheduled cancellation to run even with a synchronous sink.
      if (signal && !signal.aborted) await setImmediate();
      const outcome: Outcome = signal?.aborted
        ? { status: "incomplete", reason: "INTERRUPTED", elapsedMs: null, result: null }
        : executeAttempt(matrix.matrix, clock, firstResult.get(slot.datasetId));
      await write(Object.freeze({ ...identity, ...outcome, type: "attempt", completedAt: new Date().toISOString() }));
      if (outcome.status === "incomplete") break;
      const group = byRole[slot.datasetRole][slot.runRole];
      for (const counts of [totals, group]) {
        counts.actual++;
        counts[outcome.status]++;
      }
      if (outcome.status === "succeeded" && !firstResult.has(slot.datasetId))
        firstResult.set(slot.datasetId, outcome.result);
    }

    for (const counts of [totals, ...Object.values(byRole.pilot), ...Object.values(byRole.evaluation)]) {
      counts.incomplete = counts.planned - counts.actual;
      Object.freeze(counts);
    }
    Object.freeze(byRole.pilot);
    Object.freeze(byRole.evaluation);
    const summary: Summary = Object.freeze({
      ...header, type: "summary", status: totals.incomplete === 0 ? "complete" : "interrupted",
      completedAt: new Date().toISOString(), counts: totals, byRole: Object.freeze(byRole),
    });
    await write(summary);
    return summary;
  } });
}
