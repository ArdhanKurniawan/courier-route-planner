import "server-only";
import { isDeepStrictEqual } from "node:util";
import { DatabaseError } from "@tidbcloud/serverless";
import { sql, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { z } from "zod";
import { assertDepotEnvironment } from "@/config/depot-env";
import { getDatabase } from "@/db/client";
import {
  benchmarkCasePoints as frozenPoints,
  benchmarkCases as cases,
  distanceMatrices as matrices,
  experimentRoutePoints as points,
  experimentRuns as runs,
  experiments,
} from "@/db/schema";
import { depotId } from "@/lib/validation/depot";
import { matrixRequestId } from "@/lib/validation/distance-matrix";
import {
  attemptOrdinal,
  experimentDefinition,
  newExperimentAttempt,
  OptimizationResultError,
  storedExperiment,
  type ExperimentDefinition,
  type ExperimentResultRepository,
  type NewExperimentAttempt,
  type StoredExperiment,
  type StoredExperimentAttempt,
} from "@/lib/validation/optimization-result";
import {
  decodeAttempt,
  decodeExperiment,
  verifySources,
  type AttemptKey,
  type ExperimentKey,
} from "./optimization-result-rows";

type Database = ReturnType<typeof getDatabase>;
type Transaction = Awaited<ReturnType<Database["$client"]["begin"]>>;
type Session = Pick<Transaction, "execute">;

const dialect = new MySqlDialect();
const insertAck = z.object({
  rowsAffected: z.literal(1),
  lastInsertId: depotId,
});
const pointAck = z.object({ rowsAffected: z.number().int().positive() });
const pointBatchSize = 100;

function selectExperiment(key: ExperimentKey) {
  const scope =
    "id" in key
      ? sql`${experiments.id} = ${BigInt(key.id)}`
      : sql`${experiments.requestId} = ${key.requestId}`;
  return sql`
    SELECT CAST(CASE WHEN ${experiments.id} IS NULL THEN NULL ELSE JSON_OBJECT(
      'id', CAST(${experiments.id} AS CHAR),
      'requestId', ${experiments.requestId},
      'benchmarkCaseId', CAST(${experiments.benchmarkCaseId} AS CHAR),
      'distanceMatrixId', CAST(${experiments.distanceMatrixId} AS CHAR),
      'inputHash', ${experiments.inputHash},
      'matrixHash', ${experiments.matrixHash},
      'algorithm', ${experiments.algorithm},
      'algorithmVersion', ${experiments.algorithmVersion},
      'createdAt', CAST(${experiments.createdAt} AS CHAR)
    ) END AS CHAR) AS experiment
    FROM (SELECT 1) anchor
    LEFT JOIN ${experiments} ON ${scope}
  `;
}

function selectSources(definition: ExperimentDefinition) {
  return sql`
    SELECT CAST(JSON_OBJECT(
      'benchmarkCaseId', CAST(${cases.id} AS CHAR),
      'distanceMatrixId', CAST(${matrices.id} AS CHAR),
      'matrixCaseId', CAST(${matrices.benchmarkCaseId} AS CHAR),
      'inputHash', ${cases.inputHash},
      'matrixInputHash', ${matrices.inputHash},
      'matrixHash', ${matrices.matrixHash},
      'casePointCount', ${cases.pointCount},
      'matrixPointCount', ${matrices.pointCount}
    ) AS CHAR) AS sources
    FROM (SELECT 1) anchor
    LEFT JOIN ${cases} ON ${cases.id} = ${BigInt(definition.benchmarkCaseId)}
    LEFT JOIN ${matrices} ON ${matrices.id} = ${BigInt(definition.distanceMatrixId)}
  `;
}

function selectAttempt(experimentId: string, key: AttemptKey) {
  const scope =
    "requestId" in key
      ? sql`${runs.requestId} = ${key.requestId}`
      : sql`${runs.runNumber} = ${key.runNumber} AND ${runs.attemptNumber} = ${key.attemptNumber}`;
  return sql`
    SELECT CAST(CASE WHEN ${runs.id} IS NULL THEN NULL ELSE JSON_OBJECT(
      'id', CAST(${runs.id} AS CHAR),
      'experimentId', CAST(${runs.experimentId} AS CHAR),
      'benchmarkCaseId', CAST(${runs.benchmarkCaseId} AS CHAR),
      'requestId', ${runs.requestId},
      'runNumber', ${runs.runNumber},
      'attemptNumber', ${runs.attemptNumber},
      'status', ${runs.status},
      'timingKind', ${runs.timingKind},
      'failureCode', ${runs.failureCode},
      'startedAt', CAST(${runs.startedAt} AS CHAR),
      'completedAt', CAST(${runs.completedAt} AS CHAR),
      'metrics', JSON_OBJECT(
        'baselineDistanceM', ${runs.baselineDistanceM},
        'hybridDistanceM', ${runs.hybridDistanceM},
        'distanceSavedM', ${runs.distanceSavedM},
        'improvementPercentage', ${runs.improvementPercentage},
        'executionTimeMs', ${runs.executionTimeMs},
        'customerCount', ${runs.customerCount},
        'visitedCustomerCount', ${runs.visitedCustomerCount},
        'routeValid', CAST(${runs.routeValid} AS SIGNED),
        'twoOptPasses', ${runs.twoOptPasses},
        'acceptedImprovements', ${runs.acceptedImprovements}
      )
    ) END AS CHAR) AS attempt,
    CAST(CASE WHEN ${points.experimentRunId} IS NULL THEN NULL ELSE JSON_OBJECT(
      'experimentRunId', CAST(${points.experimentRunId} AS CHAR),
      'benchmarkCaseId', CAST(${points.benchmarkCaseId} AS CHAR),
      'routeKind', ${points.routeKind},
      'sequenceNumber', ${points.sequenceNumber},
      'nodeIndex', ${points.nodeIndex},
      'distanceFromPreviousM', ${points.distanceFromPreviousM},
      'frozenKind', ${frozenPoints.kind}
    ) END AS CHAR) AS route_point
    FROM (SELECT 1) anchor
    LEFT JOIN ${runs} ON ${runs.experimentId} = ${BigInt(experimentId)} AND ${scope}
    LEFT JOIN ${points} ON ${points.experimentRunId} = ${runs.id}
    LEFT JOIN ${frozenPoints} ON ${frozenPoints.caseId} = ${points.benchmarkCaseId}
      AND ${frozenPoints.nodeIndex} = ${points.nodeIndex}
    ORDER BY ${points.routeKind}, ${points.sequenceNumber}
  `;
}

async function selectRows(session: Session, statement: SQL): Promise<unknown> {
  const query = dialect.sqlToQuery(statement);
  return session.execute(query.sql, query.params);
}

async function readExperiment(session: Session, key: ExperimentKey) {
  return decodeExperiment(
    await selectRows(session, selectExperiment(key)),
    key,
  );
}

async function readAttempt(
  session: Session,
  experimentId: string,
  key: AttemptKey,
) {
  return decodeAttempt(
    await selectRows(session, selectAttempt(experimentId, key)),
    experimentId,
    key,
  );
}

function checked<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value);
  if (!result.success) throw new OptimizationResultError("INVALID_INPUT");
  return result.data;
}

function sqlUtc(timestamp: string) {
  return timestamp.replace("T", " ").slice(0, -1);
}

class HeaderInsertError extends Error {
  constructor(cause: unknown) {
    super("Optimization result header insert failed", { cause });
  }
}

async function insertHeader(
  tx: Transaction,
  statement: { sql: string; params: unknown[] },
) {
  const response = await tx
    .execute(statement.sql, statement.params, { fullResult: true })
    .catch((error: unknown) => {
      throw new HeaderInsertError(error);
    });
  const ack = insertAck.safeParse(response);
  if (!ack.success) throw new OptimizationResultError("CORRUPT_RESULT");
  return ack.data.lastInsertId;
}

async function insertAttempt(
  db: Database,
  tx: Transaction,
  attempt: NewExperimentAttempt,
) {
  const { metrics, routePoints, ...header } = attempt;
  const insert = db
    .insert(runs)
    .values({
      ...header,
      ...metrics,
      experimentId: BigInt(header.experimentId),
      benchmarkCaseId: BigInt(header.benchmarkCaseId),
      startedAt: sqlUtc(header.startedAt),
      completedAt: sqlUtc(header.completedAt),
    })
    .toSQL();
  const id = await insertHeader(tx, insert);
  for (let start = 0; start < routePoints.length; start += pointBatchSize) {
    const rows = routePoints
      .slice(start, start + pointBatchSize)
      .map((point) => ({
        ...point,
        experimentRunId: BigInt(id),
        benchmarkCaseId: BigInt(header.benchmarkCaseId),
      }));
    const insertPoints = db.insert(points).values(rows).toSQL();
    const ack = pointAck.safeParse(
      await tx.execute(insertPoints.sql, insertPoints.params, {
        fullResult: true,
      }),
    );
    if (!ack.success || ack.data.rowsAffected !== rows.length)
      throw new OptimizationResultError("CORRUPT_RESULT");
  }
  return id;
}

function unavailable(error: unknown) {
  return error instanceof OptimizationResultError
    ? error
    : new OptimizationResultError("UNAVAILABLE");
}

function defaultDatabase() {
  assertDepotEnvironment();
  return getDatabase();
}

function experimentReplay(
  stored: StoredExperiment,
  requested: ExperimentDefinition,
) {
  if (
    !isDeepStrictEqual(stored, {
      ...requested,
      id: stored.id,
      createdAt: stored.createdAt,
    })
  ) {
    throw new OptimizationResultError("REQUEST_CONFLICT", requested.requestId);
  }
  return stored;
}

function attemptReplay(
  stored: StoredExperimentAttempt,
  requested: NewExperimentAttempt,
) {
  if (
    stored.experimentId !== requested.experimentId ||
    stored.benchmarkCaseId !== requested.benchmarkCaseId ||
    stored.requestId !== requested.requestId ||
    stored.runNumber !== requested.runNumber ||
    stored.attemptNumber !== requested.attemptNumber ||
    stored.timingKind !== requested.timingKind
  )
    throw new OptimizationResultError("REQUEST_CONFLICT", requested.requestId);
  return stored;
}

export function createOptimizationResultRepository(
  acquire: () => Database = defaultDatabase,
): ExperimentResultRepository {
  async function read<T>(work: (session: Session) => Promise<T>) {
    try {
      return await work(acquire().$client);
    } catch (error) {
      throw unavailable(error);
    }
  }

  async function transact<T>(
    requestId: string,
    work: (db: Database, tx: Transaction) => Promise<T>,
    recoverConcurrentWinner: () => Promise<T | null>,
  ) {
    let db: Database;
    let tx: Transaction;
    try {
      db = acquire();
      tx = await db.$client.begin({ isolation: "REPEATABLE READ" });
    } catch (error) {
      throw unavailable(error);
    }

    let result: T;
    try {
      // All bound text here is restricted to IDs, hashes, enums and ISO timestamps.
      result = await work(db, tx);
    } catch (error) {
      const cause = error instanceof HeaderInsertError ? error.cause : error;
      // The TiDB HTTP driver clears the token on a response without TiDB-Session.
      // Sending another statement cannot verify rollback of that transaction.
      if (
        cause instanceof DatabaseError &&
        cause.status === 500 &&
        cause.details === null &&
        cause.message === "empty session, please try again"
      )
        throw new OptimizationResultError("ROLLBACK_UNKNOWN", requestId);
      try {
        await tx.rollback();
      } catch {
        throw new OptimizationResultError("ROLLBACK_UNKNOWN", requestId);
      }
      if (error instanceof HeaderInsertError) {
        const existing = await recoverConcurrentWinner();
        if (existing) return existing;
      }
      throw unavailable(cause);
    }

    try {
      await tx.commit();
    } catch {
      throw new OptimizationResultError("COMMIT_UNKNOWN", requestId);
    }
    return result;
  }

  const findExperimentByRequestId = async (request: string) => {
    const requestId = checked(matrixRequestId, request);
    return read((session) => readExperiment(session, { requestId }));
  };

  const findAttemptByRequestId = async (
    experiment: string,
    request: string,
  ) => {
    const experimentId = checked(depotId, experiment);
    const requestId = checked(matrixRequestId, request);
    return read((session) => readAttempt(session, experimentId, { requestId }));
  };

  const findAttemptBySlot = async (
    experiment: string,
    run: number,
    attempt: number,
  ) => {
    const experimentId = checked(depotId, experiment);
    const runNumber = checked(attemptOrdinal, run);
    const attemptNumber = checked(attemptOrdinal, attempt);
    return read((session) =>
      readAttempt(session, experimentId, { runNumber, attemptNumber }),
    );
  };

  return {
    async findExperiment(rawId) {
      const id = checked(depotId, rawId);
      return read((session) => readExperiment(session, { id }));
    },
    findExperimentByRequestId,
    findAttemptByRequestId,
    findAttemptBySlot,
    async appendExperiment(input) {
      const definition = checked(experimentDefinition, input);
      const { requestId, benchmarkCaseId, distanceMatrixId, createdAt } =
        definition;
      return transact(
        requestId,
        async (db, tx) => {
          const committed = await readExperiment(tx, { requestId });
          if (committed) experimentReplay(committed, definition);
          verifySources(
            await selectRows(tx, selectSources(definition)),
            definition,
          );
          if (committed) return committed;

          const insert = db
            .insert(experiments)
            .values({
              ...definition,
              benchmarkCaseId: BigInt(benchmarkCaseId),
              distanceMatrixId: BigInt(distanceMatrixId),
              createdAt: sqlUtc(createdAt),
            })
            .toSQL();
          const id = await insertHeader(tx, insert);
          const result = await readExperiment(tx, { requestId });
          if (!result || !isDeepStrictEqual(result, { ...definition, id })) {
            throw new OptimizationResultError("CORRUPT_RESULT");
          }
          return result;
        },
        async () => {
          const winner = await findExperimentByRequestId(requestId);
          return winner && experimentReplay(winner, definition);
        },
      );
    },
    async appendAttempt(experimentRecord, input) {
      const experiment = checked(storedExperiment, experimentRecord);
      const parsed = newExperimentAttempt.safeParse(input);
      if (!parsed.success) throw new OptimizationResultError("RESULT_INVALID");
      const attempt = parsed.data;
      const {
        experimentId,
        benchmarkCaseId,
        requestId,
        runNumber,
        attemptNumber,
      } = attempt;
      if (
        experiment.id !== experimentId ||
        experiment.benchmarkCaseId !== benchmarkCaseId
      ) {
        throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
      }
      return transact(
        requestId,
        async (db, tx) => {
          const stored = await readExperiment(tx, { id: experimentId });
          if (!stored)
            throw new OptimizationResultError("EXPERIMENT_NOT_FOUND");
          if (!isDeepStrictEqual(stored, experiment))
            throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
          const pointCount = verifySources(
            await selectRows(tx, selectSources(stored)),
            stored,
          );
          if (
            attempt.metrics &&
            attempt.metrics.customerCount + 1 !== pointCount
          ) {
            throw new OptimizationResultError("BENCHMARK_INPUT_MISMATCH");
          }
          const committed = await readAttempt(tx, experimentId, { requestId });
          if (committed) return attemptReplay(committed, attempt);
          const occupied = await readAttempt(tx, experimentId, {
            runNumber,
            attemptNumber,
          });
          if (occupied) {
            if (occupied.requestId === requestId)
              return attemptReplay(occupied, attempt);
            throw new OptimizationResultError("ATTEMPT_CONFLICT", requestId);
          }
          if (attemptNumber > 1) {
            const prior = await readAttempt(tx, experimentId, {
              runNumber,
              attemptNumber: attemptNumber - 1,
            });
            if (prior?.status !== "failed")
              throw new OptimizationResultError("ATTEMPT_CONFLICT", requestId);
          }

          const id = await insertAttempt(db, tx, attempt);
          const result = await readAttempt(tx, experimentId, { requestId });
          if (!result || !isDeepStrictEqual(result, { ...attempt, id })) {
            throw new OptimizationResultError("CORRUPT_RESULT");
          }
          return result;
        },
        async () => {
          const winner = await findAttemptByRequestId(experimentId, requestId);
          if (winner) return attemptReplay(winner, attempt);
          const occupied = await findAttemptBySlot(
            experimentId,
            runNumber,
            attemptNumber,
          );
          if (occupied) {
            if (occupied.requestId === requestId)
              return attemptReplay(occupied, attempt);
            throw new OptimizationResultError("ATTEMPT_CONFLICT", requestId);
          }
          return null;
        },
      );
    },
  };
}
