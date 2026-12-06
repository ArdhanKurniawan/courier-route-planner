import "server-only";

import { Buffer } from "node:buffer";
import { isDeepStrictEqual } from "node:util";
import { DatabaseError } from "@tidbcloud/serverless";
import { sql, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { z } from "zod";
import {
  chunkFormalArtifact,
  FormalArtifactStorageError,
  formalArtifactChunkBytes,
  restoreFormalArtifactBytes,
  type FormalArtifactHexRow,
} from "@/application/optimization/formal-artifact-storage";
import {
  FormalExperimentError,
  FormalHistoryDetailError,
  type FormalExperimentEntry,
  type FormalExperimentRepository,
  type FormalHistorySummary,
  type FormalWebReadBudget,
} from "@/application/optimization/formal-experiment-service";
import type { createDatabase } from "@/db/client";
import {
  formalExperimentArtifactChunks as chunks,
  formalExperimentBatches as batches,
  formalExperimentBatchDatasets as datasets,
} from "@/db/schema";
import { depotId } from "@/lib/validation/depot";
import {
  FormalArtifactError,
  formalArtifactLimits,
  parseFormalBenchmarkArtifact,
  type FormalExecutionIdentity,
  type FormalHistory,
} from "@/lib/validation/formal-benchmark-artifact";
import { formalAttemptLimit, formalDatasetLimit, formalLabel } from "@/lib/validation/formal-benchmark-plan";
import { formalHistoryDetailLimits } from "@/lib/validation/formal-history";

type Database = ReturnType<typeof createDatabase>;
type Session = Pick<Awaited<ReturnType<Database["$client"]["begin"]>>, "execute">;

const dialect = new MySqlDialect();
const pageSize = 4;
const maxChunks = Math.ceil(formalArtifactLimits.bytes / formalArtifactChunkBytes);
const recordVersion = "formal-benchmark-record/v1";
const identitySchema = z.strictObject({
  batchId: formalLabel,
  environmentRef: z.uuidv4().refine((value) => value === value.toLowerCase()),
});
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const boundedDecimal = (max: number) => z.string().regex(/^(?:0|[1-9]\d{0,7})$/u).transform(Number).pipe(z.number().max(max));
const sqlDatetime = z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/u)
  .transform((value) => value.slice(0, 19).replace(" ", "T") + "." + value.slice(20).padEnd(3, "0") + "Z")
  .pipe(z.iso.datetime({ precision: 3 }))
  .refine((value) => value.slice(0, 4) >= "1000");
const count = z.number().int().min(0).max(formalAttemptLimit);
const summarySchema = z.strictObject({
  planned: count.min(1), actual: count, succeeded: count, failed: count, incomplete: count,
}).refine(({ planned, actual, succeeded, failed, incomplete }) =>
  actual === succeeded + failed && planned === actual + incomplete);
const storedSummary = z.string().max(1024).transform((value, ctx) => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    ctx.addIssue({ code: "custom", message: "Invalid summary" });
    return z.NEVER;
  }
}).pipe(summarySchema);

const storedHeader = z.strictObject({
  ...identitySchema.shape,
  id: depotId,
  recordVersion: z.literal(recordVersion),
  artifactSha256: digest,
  byteCount: boundedDecimal(formalArtifactLimits.bytes).refine((size) => size > 0),
  chunkCount: boundedDecimal(maxChunks),
  observedRecords: boundedDecimal(formalArtifactLimits.records).refine((size) => size > 0),
  tailBytes: boundedDecimal(formalArtifactLimits.recordBytes),
  status: z.enum(["complete", "interrupted", "partial"]),
  startedAt: sqlDatetime,
  completedAt: sqlDatetime.nullable(),
  importedAt: sqlDatetime,
  summary: storedSummary,
}).refine((header) =>
  header.chunkCount === Math.ceil(header.byteCount / formalArtifactChunkBytes) &&
  header.tailBytes < header.byteCount &&
  header.tailBytes <= (header.status === "partial" ? formalArtifactLimits.recordBytes : 0) &&
  (header.status === "partial") === (header.completedAt === null) &&
  (header.status === "partial" || (header.status === "complete") === (header.summary.incomplete === 0)));

const datasetFields = {
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  inputHash: digest,
  matrixHash: digest,
};
type DatasetReference = z.output<z.ZodObject<typeof datasetFields>>;
const sourceFields = {
  ownerId: depotId,
  caseInputHash: digest,
  matrixInputHash: digest,
  storedMatrixHash: digest,
};
const storedDataset = z.strictObject({
  ...datasetFields,
  ...sourceFields,
  ordinal: boundedDecimal(formalDatasetLimit - 1),
  datasetId: formalLabel,
  role: z.enum(["pilot", "evaluation"]),
});
const storedSource = z.strictObject({
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  ...sourceFields,
});
const storedChunk = z.strictObject({
  ordinal: boundedDecimal(maxChunks - 1),
  hex: z.string().min(2).max(formalArtifactChunkBytes * 2),
});

function unavailable() {
  return new FormalExperimentError("UNAVAILABLE");
}

function sqlUtc(value: string) {
  const utc = value.replace("T", " ").slice(0, -1);
  sqlDatetime.parse(utc);
  return utc;
}

function expectedDatasets(history: FormalHistory) {
  return history.plan.datasets.map(({ datasetId, role, benchmarkCaseId, distanceMatrixId, inputHash, matrixHash }, ordinal) => ({
    datasetId, role, benchmarkCaseId, distanceMatrixId, inputHash, matrixHash, ordinal,
  }));
}

function sourceMatches(
  expected: DatasetReference,
  source: z.output<typeof storedSource> | undefined,
) {
  return source?.benchmarkCaseId === expected.benchmarkCaseId &&
    source.distanceMatrixId === expected.distanceMatrixId &&
    source.ownerId === expected.benchmarkCaseId &&
    source.caseInputHash === expected.inputHash &&
    source.matrixInputHash === expected.inputHash &&
    source.storedMatrixHash === expected.matrixHash;
}

function verifiedHistory(bytes: Uint8Array) {
  const { history } = parseFormalBenchmarkArtifact(bytes);
  return { ...history, evidence: "snapshot-and-routes-verified" as const };
}

function execute(session: Session, statement: SQL) {
  const { sql: text, params } = dialect.sqlToQuery(statement);
  return session.execute(text, params, { fullResult: true });
}

const headerProjection = sql`
  CAST(b.id AS CHAR) AS id, b.batch_id AS batchId, b.environment_ref AS environmentRef,
  b.artifact_sha256 AS artifactSha256, b.record_version AS recordVersion,
  CAST(b.artifact_byte_count AS CHAR) AS byteCount, CAST(b.chunk_count AS CHAR) AS chunkCount,
  CAST(b.observed_record_count AS CHAR) AS observedRecords, CAST(b.tail_byte_count AS CHAR) AS tailBytes,
  b.status, CAST(b.started_at AS CHAR) AS startedAt, CAST(b.completed_at AS CHAR) AS completedAt,
  CAST(b.imported_at AS CHAR) AS importedAt,
  CASE WHEN OCTET_LENGTH(CAST(b.summary_json AS CHAR)) <= 1024
    THEN CAST(b.summary_json AS CHAR) ELSE NULL END AS summary
`;
const emptyHeader = z.strictObject({
  id: z.null(), batchId: z.null(), environmentRef: z.null(), artifactSha256: z.null(),
  recordVersion: z.null(), byteCount: z.null(), chunkCount: z.null(), observedRecords: z.null(),
  tailBytes: z.null(), status: z.null(), startedAt: z.null(), completedAt: z.null(),
  importedAt: z.null(), summary: z.null(),
});
const sourceProjection = sql`
  CAST(m.benchmark_case_id AS CHAR) AS ownerId, c.input_hash AS caseInputHash,
  m.input_hash AS matrixInputHash, m.matrix_hash AS storedMatrixHash
`;

async function verifySources(session: Session, definitions: ReturnType<typeof expectedDatasets>) {
  const ids = sql.join(definitions.map(({ distanceMatrixId }) => sql`${BigInt(distanceMatrixId)}`), sql`, `);
  const result = await execute(session, sql`
    SELECT CAST(c.id AS CHAR) AS benchmarkCaseId, CAST(m.id AS CHAR) AS distanceMatrixId, ${sourceProjection}
    FROM (SELECT 1) anchor
    LEFT JOIN (distance_matrices m INNER JOIN benchmark_cases c ON c.id = m.benchmark_case_id)
      ON m.id IN (${ids})
    LIMIT ${formalDatasetLimit + 1}
  `);
  const rows = z.array(storedSource).max(formalDatasetLimit).safeParse(result.rows);
  if (!rows.success || rows.data.length !== definitions.length)
    throw new FormalExperimentError("SNAPSHOT_MISMATCH");
  const byId = new Map(rows.data.map((row) => [row.distanceMatrixId, row]));
  if (!definitions.every((definition) => sourceMatches(definition, byId.get(definition.distanceMatrixId))))
    throw new FormalExperimentError("SNAPSHOT_MISMATCH");
}

function checkWebReadBudget(webRead?: FormalWebReadBudget) {
  if (webRead && (webRead.signal.aborted || performance.now() >= webRead.deadline))
    throw new FormalHistoryDetailError("UNAVAILABLE");
}

async function readExecution(session: Session, identity: FormalExecutionIdentity, webRead?: FormalWebReadBudget) {
  const corrupt = () => webRead ? new FormalHistoryDetailError("CORRUPT_HISTORY") : unavailable();
  async function read(statement: SQL, columns: object, anchorEmpty = false) {
    checkWebReadBudget(webRead);
    // An all-null row confirms missing records even when TiDB omits empty row arrays.
    // Sort the bounded page by numeric ordinal because the projection uses strings.
    const query = webRead && anchorEmpty ? sql`
      SELECT web_rows.* FROM (SELECT 1) AS anchor
      LEFT JOIN (${statement}) AS web_rows ON TRUE
      ORDER BY CAST(web_rows.ordinal AS UNSIGNED)
    ` : statement;
    const result = await execute(session, query);
    checkWebReadBudget(webRead);
    if (webRead) {
      const aliases = Object.keys(columns).sort();
      if (!result.rows?.length || !isDeepStrictEqual(Object.keys(result.types ?? {}).sort(), aliases) ||
          result.rows.some((row) => !isDeepStrictEqual(Object.keys(row).sort(), aliases) ||
            Object.values(row).some((value) => value !== null && typeof value !== "string")))
        throw unavailable();
    }
    return result;
  }

  // TiDB can omit rows for an empty result. The anchor makes a miss explicit.
  const result = await read(sql`
    SELECT ${headerProjection}
    FROM (SELECT 1) anchor
    LEFT JOIN formal_experiment_batches b
      ON b.batch_id = ${identity.batchId} AND b.environment_ref = ${identity.environmentRef}
    LIMIT 2
  `, emptyHeader.shape);
  if (!result.rows?.length) throw unavailable();
  if (result.rows.length !== 1) throw corrupt();
  if (emptyHeader.safeParse(result.rows[0]).success) return null;
  const header = storedHeader.parse(result.rows[0]);
  if (header.batchId !== identity.batchId || header.environmentRef !== identity.environmentRef) throw corrupt();
  if (webRead && (header.byteCount > formalHistoryDetailLimits.artifactBytes ||
    header.chunkCount > formalHistoryDetailLimits.chunks))
    throw new FormalHistoryDetailError("HISTORY_DETAIL_LIMIT");

  const batchPk = BigInt(header.id);
  const references = await read(sql`
    SELECT CAST(d.dataset_ordinal AS CHAR) AS ordinal, d.dataset_id AS datasetId, d.role,
      CAST(d.benchmark_case_id AS CHAR) AS benchmarkCaseId, CAST(d.distance_matrix_id AS CHAR) AS distanceMatrixId,
      d.input_hash AS inputHash, d.matrix_hash AS matrixHash, ${sourceProjection}
    FROM formal_experiment_batch_datasets d
    LEFT JOIN benchmark_cases c ON c.id = d.benchmark_case_id
    LEFT JOIN distance_matrices m ON m.id = d.distance_matrix_id
    WHERE d.batch_pk = ${batchPk}
    ORDER BY d.dataset_ordinal
    LIMIT ${formalDatasetLimit + 1}
  `, storedDataset.shape, true);
  const savedDatasets = z.array(storedDataset).min(1).max(formalDatasetLimit).parse(references.rows);
  const hexRows: FormalArtifactHexRow[] = [];
  for (let offset = 0; offset < header.chunkCount; offset += pageSize) {
    const remaining = header.chunkCount - offset;
    const page = await read(sql`
      SELECT CAST(chunk_ordinal AS CHAR) AS ordinal,
        CASE WHEN OCTET_LENGTH(payload) BETWEEN 1 AND ${formalArtifactChunkBytes}
          THEN CAST(HEX(payload) AS CHAR) ELSE NULL END AS hex
      FROM formal_experiment_artifact_chunks
      WHERE batch_pk = ${batchPk} AND chunk_ordinal > ${offset - 1}
      ORDER BY chunk_ordinal
      LIMIT ${remaining <= pageSize ? pageSize + 1 : pageSize}`, storedChunk.shape, true);
    if (page.rows?.length !== Math.min(remaining, pageSize)) throw corrupt();
    for (const row of page.rows) hexRows.push(storedChunk.parse(row));
  }
  const rawBytes = restoreFormalArtifactBytes(header, hexRows);
  const history = verifiedHistory(rawBytes);
  const expected = expectedDatasets(history);
  if (!isDeepStrictEqual(history.identity, identity) ||
      history.status !== header.status || history.startedAt !== header.startedAt ||
      history.completedAt !== header.completedAt || history.observedRecords !== header.observedRecords ||
      history.tailBytes !== header.tailBytes || !isDeepStrictEqual(history.counts, header.summary) ||
      expected.length !== savedDatasets.length) throw corrupt();
  for (const [ordinal, dataset] of expected.entries()) {
    const saved = savedDatasets[ordinal];
    if (saved.ordinal !== ordinal || saved.datasetId !== dataset.datasetId || saved.role !== dataset.role ||
        saved.inputHash !== dataset.inputHash || saved.matrixHash !== dataset.matrixHash ||
        !sourceMatches(dataset, saved)) throw corrupt();
  }
  return { header, entry: { artifactSha256: header.artifactSha256, rawBytes, history } };
}

function duplicate(error: unknown) {
  if (!(error instanceof DatabaseError)) return false;
  const code: unknown = error.details?.code;
  return code === 1062 || code === "1062";
}

function lostSession(error: unknown) {
  return error instanceof DatabaseError && error.status === 500 && error.details === null &&
    error.message === "empty session, please try again";
}

async function finish(session: Session, action: "COMMIT" | "ROLLBACK") {
  const result = await session.execute(action, [], { fullResult: true });
  if (result.rowCount !== 0 || Object.keys(result.types ?? {}).length !== 0 ||
      (result.rowsAffected !== null && result.rowsAffected !== 0) ||
      (result.lastInsertId !== null && result.lastInsertId !== "0")) throw unavailable();
}

function prepareEntry(entry: FormalExperimentEntry) {
  try {
    // Copy the caller's bytes and derive all stored fields before acquiring a session.
    const packed = chunkFormalArtifact(entry.rawBytes);
    const rawBytes = Buffer.concat(packed.chunks.map(({ bytes }) => bytes), packed.metadata.byteCount);
    const history = verifiedHistory(rawBytes);
    if (packed.metadata.artifactSha256 !== entry.artifactSha256 ||
        !isDeepStrictEqual(history, entry.history)) throw unavailable();
    return {
      ...packed,
      rawBytes,
      history,
      definitions: expectedDatasets(history),
      header: {
        ...history.identity,
        ...packed.metadata,
        recordVersion,
        observedRecords: history.observedRecords,
        tailBytes: history.tailBytes,
        status: history.status,
        startedAt: sqlUtc(history.startedAt),
        completedAt: history.completedAt ? sqlUtc(history.completedAt) : null,
        importedAt: sqlUtc(new Date().toISOString()),
        summary: history.counts,
      },
    };
  } catch {
    throw unavailable();
  }
}

// Acquisition is supplied only by a reviewed operator boundary. This module
// neither reads environment variables nor registers a runtime writer.
export function createFormalExperimentRepository(acquire: () => Database): FormalExperimentRepository {
  async function findByExecution(rawIdentity: FormalExecutionIdentity, webRead?: FormalWebReadBudget) {
    const identity = identitySchema.safeParse(rawIdentity);
    if (!identity.success)
      throw webRead ? new FormalHistoryDetailError("UNAVAILABLE") : unavailable();
    try {
      checkWebReadBudget(webRead);
      return (await readExecution(acquire().$client, identity.data, webRead))?.entry ?? null;
    } catch (error) {
      if (webRead) {
        if (error instanceof FormalHistoryDetailError) throw error;
        if (error instanceof z.ZodError || error instanceof FormalArtifactStorageError || error instanceof FormalArtifactError)
          throw new FormalHistoryDetailError("CORRUPT_HISTORY");
        throw new FormalHistoryDetailError("UNAVAILABLE");
      }
      throw unavailable();
    }
  }

  return {
    findByExecution,
    async list(limit) {
      try {
        if (!Number.isInteger(limit) || limit < 1 || limit > 25) throw unavailable();
        const result = await execute(acquire().$client, sql`
          SELECT ${headerProjection}
          FROM (SELECT 1) anchor
          LEFT JOIN (SELECT * FROM formal_experiment_batches ORDER BY id DESC LIMIT ${limit}) b ON TRUE
          ORDER BY b.id DESC`);
        if (result.rows?.length === 1 && emptyHeader.safeParse(result.rows[0]).success) return [];
        const headers = z.array(storedHeader).min(1).max(limit).parse(result.rows);
        if (headers.some((header, index) => index > 0 && BigInt(headers[index - 1].id) <= BigInt(header.id)))
          throw unavailable();
        return headers.map((header): FormalHistorySummary => ({
          identity: { batchId: header.batchId, environmentRef: header.environmentRef },
          status: header.status, evidence: "preliminary", startedAt: header.startedAt,
          completedAt: header.completedAt, counts: header.summary,
        }));
      } catch {
        throw unavailable();
      }
    },
    async append(entry) {
      const prepared = prepareEntry(entry);
      const { definitions, history } = prepared;
      let db: Database;
      let tx: Awaited<ReturnType<Database["$client"]["begin"]>>;
      try {
        db = acquire();
        tx = await db.$client.begin({ isolation: "REPEATABLE READ" });
      } catch {
        throw unavailable();
      }

      let insertingHeader = false;
      try {
        await verifySources(tx, definitions);
        const insert = db.insert(batches).values(prepared.header).toSQL();
        insertingHeader = true;
        const ack = await tx.execute(insert.sql, insert.params, { fullResult: true });
        insertingHeader = false;
        if (ack.rowsAffected !== 1 || ack.rowCount !== 0) throw unavailable();
        const id = depotId.parse(ack.lastInsertId);
        const batchPk = BigInt(id);
        const refs = db.insert(datasets).values(definitions.map((dataset) => ({
          ...dataset, batchPk, benchmarkCaseId: BigInt(dataset.benchmarkCaseId),
          distanceMatrixId: BigInt(dataset.distanceMatrixId),
        }))).toSQL();
        const refsAck = await tx.execute(refs.sql, refs.params, { fullResult: true });
        if (refsAck.rowsAffected !== definitions.length || refsAck.rowCount !== 0) throw unavailable();
        for (const { ordinal, bytes } of prepared.chunks) {
          const part = db.insert(chunks).values({ batchPk, ordinal, payload: bytes }).toSQL();
          const partAck = await tx.execute(part.sql, part.params, { fullResult: true });
          if (partAck.rowsAffected !== 1 || partAck.rowCount !== 0) throw unavailable();
        }
        const saved = await readExecution(tx, history.identity);
        if (!saved || saved.header.id !== id || sqlUtc(saved.header.importedAt) !== prepared.header.importedAt ||
            saved.entry.artifactSha256 !== prepared.metadata.artifactSha256 ||
            !Buffer.from(saved.entry.rawBytes).equals(prepared.rawBytes)) throw unavailable();
      } catch (error) {
        if (lostSession(error)) throw new FormalExperimentError("ROLLBACK_UNKNOWN");
        try {
          await finish(tx, "ROLLBACK");
        } catch {
          throw new FormalExperimentError("ROLLBACK_UNKNOWN");
        }
        // The service performs the independent, verified winner lookup on conflict.
        if (insertingHeader && duplicate(error)) throw new FormalExperimentError("CONFLICT");
        throw error instanceof FormalExperimentError ? error : unavailable();
      }

      try {
        await finish(tx, "COMMIT");
        // A successful SDK ACK can contain no execution result. Require exact
        // bytes and verified references in a separate session before confirming.
        const confirmed = await findByExecution(history.identity);
        if (!confirmed || confirmed.artifactSha256 !== prepared.metadata.artifactSha256 ||
            !Buffer.from(confirmed.rawBytes).equals(prepared.rawBytes)) throw unavailable();
      } catch {
        // The service may reconcile once by exact identity. Never reissue a write.
        throw new FormalExperimentError("COMMIT_UNKNOWN");
      }
    },
  };
}
