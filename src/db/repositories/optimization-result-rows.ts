import "server-only";
import { z } from "zod";
import { depotId } from "@/lib/validation/depot";
import {
  newExperimentAttempt,
  OptimizationResultError,
  storedExperiment,
  type ExperimentDefinition,
  type StoredExperimentAttempt,
} from "@/lib/validation/optimization-result";

export type ExperimentKey = { id: string } | { requestId: string };
export type AttemptKey =
  { requestId: string } | { runNumber: number; attemptNumber: number };

const sqlUtc = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/u)
  .transform((value) => {
    const [date, fraction = ""] = value.split(".");
    return `${date.replace(" ", "T")}.${fraction.padEnd(3, "0")}Z`;
  });
const encoded = z
  .string()
  .transform((value: string): unknown => JSON.parse(value));
const experimentRows = z.tuple([z.object({ experiment: encoded.nullable() })]);
const experimentHeader = z.object({ createdAt: sqlUtc }).passthrough();
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const positiveCount = z.number().int().positive();
const sourcesRows = z.tuple([z.object({ sources: encoded })]);
const sourcesHeader = z.strictObject({
  benchmarkCaseId: depotId.nullable(),
  distanceMatrixId: depotId.nullable(),
  matrixCaseId: depotId.nullable(),
  inputHash: hash.nullable(),
  matrixInputHash: hash.nullable(),
  matrixHash: hash.nullable(),
  casePointCount: positiveCount.nullable(),
  matrixPointCount: positiveCount.nullable(),
});

const attemptRows = z
  .array(
    z.object({
      attempt: z.string().nullable(),
      route_point: z.string().nullable(),
    }),
  )
  .min(1);
const attemptHeader = z
  .object({
    id: depotId,
    startedAt: sqlUtc,
    completedAt: sqlUtc,
    status: z.enum(["succeeded", "failed"]),
    metrics: z.strictObject({
      baselineDistanceM: z.number().nullable(),
      hybridDistanceM: z.number().nullable(),
      distanceSavedM: z.number().nullable(),
      improvementPercentage: z.number().nullable(),
      executionTimeMs: z.number().nullable(),
      customerCount: z.number().nullable(),
      visitedCustomerCount: z.number().nullable(),
      routeValid: z.union([z.literal(0), z.literal(1)]).nullable(),
      twoOptPasses: z.number().nullable(),
      acceptedImprovements: z.number().nullable(),
    }),
  })
  .passthrough();
const routeReference = z
  .object({
    benchmarkCaseId: depotId,
    experimentRunId: depotId,
    frozenKind: z.enum(["depot", "order"]),
    nodeIndex: z.number(),
  })
  .passthrough();

function corrupt() {
  return new OptimizationResultError("CORRUPT_RESULT");
}

export function decodeExperiment(raw: unknown, key: ExperimentKey) {
  try {
    const [{ experiment }] = experimentRows.parse(raw);
    if (experiment === null) return null;
    const result = storedExperiment.parse(experimentHeader.parse(experiment));
    if ("id" in key ? result.id !== key.id : result.requestId !== key.requestId)
      throw corrupt();
    return result;
  } catch {
    throw corrupt();
  }
}

export function verifySources(raw: unknown, definition: ExperimentDefinition) {
  let sources;
  try {
    const [{ sources: header }] = sourcesRows.parse(raw);
    sources = sourcesHeader.parse(header);
  } catch {
    throw corrupt();
  }
  if (
    sources.benchmarkCaseId !== definition.benchmarkCaseId ||
    sources.distanceMatrixId !== definition.distanceMatrixId ||
    sources.matrixCaseId !== definition.benchmarkCaseId ||
    sources.inputHash !== definition.inputHash ||
    sources.matrixInputHash !== definition.inputHash ||
    sources.matrixHash !== definition.matrixHash ||
    sources.casePointCount === null ||
    sources.casePointCount !== sources.matrixPointCount
  ) {
    throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
  }
  return sources.casePointCount;
}

export function decodeAttempt(
  raw: unknown,
  experimentId: string,
  key: AttemptKey,
): StoredExperimentAttempt | null {
  try {
    const rows = attemptRows.parse(raw);
    const [{ attempt: header, route_point: firstPoint }] = rows;
    if (rows.length === 1 && header === null && firstPoint === null)
      return null;
    const { id, metrics, ...candidate } = attemptHeader.parse(
      encoded.parse(header),
    );
    if (
      candidate.status === "failed" &&
      Object.values(metrics).some((value) => value !== null)
    ) {
      throw corrupt();
    }
    const routePoints = rows.flatMap(({ attempt, route_point }) => {
      if (attempt !== header) throw corrupt();
      if (route_point === null) {
        if (rows.length === 1 && candidate.status === "failed") return [];
        throw corrupt();
      }
      const { benchmarkCaseId, experimentRunId, frozenKind, ...point } =
        routeReference.parse(encoded.parse(route_point));
      if (
        benchmarkCaseId !== candidate.benchmarkCaseId ||
        experimentRunId !== id ||
        frozenKind !== (point.nodeIndex === 0 ? "depot" : "order")
      )
        throw corrupt();
      return [point];
    });
    const validated = newExperimentAttempt.parse({
      ...candidate,
      metrics:
        candidate.status === "failed"
          ? null
          : { ...metrics, routeValid: metrics.routeValid === 1 },
      routePoints,
    });
    const matchesKey =
      "requestId" in key
        ? validated.requestId === key.requestId
        : validated.runNumber === key.runNumber &&
          validated.attemptNumber === key.attemptNumber;
    if (validated.experimentId !== experimentId || !matchesKey) throw corrupt();
    return { ...validated, id };
  } catch {
    throw corrupt();
  }
}
