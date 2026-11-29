// @vitest-environment node
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { DatabaseError } from "@tidbcloud/serverless";
import { sql, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { format as mysqlFormat } from "mysql2";
import { describe, expect, it } from "vitest";
import { chunkFormalArtifact, formalArtifactChunkBytes, restoreFormalArtifactBytes } from "@/application/optimization/formal-artifact-storage";
import { createDatabase, DatabaseTransportError } from "@/db/client";
import { formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";
import { fakeDatabaseUrl, type DatabaseFetch } from "../fixtures/tidb-http";

const dialect = new MySqlDialect();
const batchPk = "9223372036854775807";
const identity = ["B".repeat(64), "210c52d1-32a2-4fad-877e-ca5e58d8a12e"] as const;
const stamp = "2026-11-29 04:22:11.123";
type Session = Pick<ReturnType<typeof createDatabase>["$client"], "execute">;
type Packed = ReturnType<typeof chunkFormalArtifact>;

function execute(session: Session, statement: SQL) {
  const { sql: text, params } = dialect.sqlToQuery(statement);
  return session.execute(text, params, { fullResult: true });
}

function getSignal(init: Parameters<DatabaseFetch>[1]) {
  if (!init || !("signal" in init) || !(init.signal instanceof AbortSignal)) throw new Error("missing request signal");
  return init.signal;
}

function objectRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.some((row) => !row || typeof row !== "object" || Array.isArray(row)))
    throw new Error("expected named rows");
  return value as Record<string, unknown>[];
}

function readBoundedInteger(value: unknown, max: number) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,7})$/u.test(value) || Number(value) > max)
    throw new Error("READBACK");
  return Number(value);
}

const insertChunk = ({ ordinal, bytes }: Packed["chunks"][number]) =>
  sql`INSERT INTO formal_experiment_artifact_chunks (batch_pk, chunk_ordinal, payload) VALUES (${BigInt(batchPk)}, ${ordinal}, ${bytes})`;
const readPage = (after: number, last: boolean) =>
  sql`SELECT CAST(chunk_ordinal AS CHAR) AS ordinal, CASE WHEN OCTET_LENGTH(payload) BETWEEN 1 AND ${formalArtifactChunkBytes} THEN CAST(HEX(payload) AS CHAR) ELSE NULL END AS hex FROM formal_experiment_artifact_chunks WHERE batch_pk = ${BigInt(batchPk)} AND chunk_ordinal > ${after} ORDER BY chunk_ordinal LIMIT ${last ? 5 : 4}`;

function reply(payload: object = {}, session: string | null = "fixture-session") {
  return Response.json(payload, { headers: session ? { "TiDB-Session": session } : {} });
}
const column = (name: string, type: string) => ({ name, type, nullable: false });
const hexRows = (chunks: Packed["chunks"]) => ({
  types: [column("ordinal", "VARCHAR"), column("hex", "VARCHAR")],
  rows: chunks.map(({ ordinal, bytes }) => [String(ordinal), Buffer.from(bytes).toString("hex").toUpperCase()]),
});
const identityRow = (digest: string | null) => ({
  types: [column("id", "BIGINT"), column("artifact_sha256", "CHAR")],
  rows: [[digest === null ? null : batchPk, digest]],
});
const affected = (total: number) => ({ rowsAffected: total });
const oneHeader = { rowsAffected: 1, sLastInsertID: batchPk };
const datasetRows = (count: number) => Array.from({ length: count }, (_, ordinal) => ({
  ordinal,
  id: String(ordinal).padStart(2, "0") + "D".repeat(62),
  role: "evaluation",
  case_id: (BigInt(batchPk) - BigInt(ordinal)).toString(),
  matrix_id: (BigInt(batchPk) - BigInt(ordinal) - BigInt(100)).toString(),
  input_hash: ordinal.toString(16).padStart(64, "1"),
  matrix_hash: ordinal.toString(16).padStart(64, "2"),
}));

describe("installed formal artifact driver contracts", () => {
  it.each([
    ["@tidbcloud/serverless", "0.3.0"], ["drizzle-orm", "0.45.3"], ["mysql2", "3.24.5"],
  ])("uses installed %s %s", (name, version) => {
    const manifest = new URL(`../../node_modules/${name}/package.json`, import.meta.url);
    expect(JSON.parse(readFileSync(manifest, "utf8")).version).toBe(version);
  });

  it("serializes Drizzle-bound UInt8Array and Buffer as SQL binary literals and preserves BIGINT strings", async () => {
    const encodings: string[] = [];
    const mock: DatabaseFetch = async (url, init) => {
      expect(url).toBe("https://http-fixture.invalid/v1beta/sql");
      expect(init?.method).toBe("POST");
      expect(init?.cache).toBe("no-store");
      expect(getSignal(init)).toBeInstanceOf(AbortSignal);
      encodings.push(JSON.parse(init?.body ?? "{}").query);
      return reply({ rowsAffected: 1, sLastInsertID: batchPk });
    };
    const db = createDatabase(fakeDatabaseUrl, mock);
    const bytes = new Uint8Array([0, 0x27, 0x5c, 0xf0, 0x9f, 0xff]);
    const expected = `INSERT INTO formal_experiment_artifact_chunks (batch_pk, chunk_ordinal, payload) VALUES (${batchPk}, 0, 0x00275cf09fff)`;
    const first = await db.execute(insertChunk({ ordinal: 0, bytes }));
    const second = await execute(db.$client, insertChunk({ ordinal: 0, bytes: Buffer.from(bytes) }));
    expect(first.lastInsertId).toBe(batchPk);
    expect(second.lastInsertId).toBe(batchPk);
    expect(encodings).toEqual([expected, expected]);
    expect(mysqlFormat("SELECT ?, ?", [batchPk, Buffer.from(bytes)])).toBe(`SELECT '${batchPk}', X'00275cf09fff'`);
  });

  it("demonstrates lossy native BLOB decoding and keeps strict HEX text for the codec", async () => {
    const { metadata } = chunkFormalArtifact(new Uint8Array([0, 0xa1, 0xff]));
    const db = createDatabase(fakeDatabaseUrl, async () => reply({
      types: [column("id", "BIGINT"), column("good_blob", "MEDIUMBLOB"), column("bad_blob", "MEDIUMBLOB"), column("hex", "VARCHAR")],
      rows: [[batchPk, "00A1FF", "GGa1ff1", "00A1FF"]],
    }));
    const [row] = objectRows(await db.$client.execute("SELECT id, good_blob, bad_blob, hex FROM fixture"));
    expect(row.id).toBe(batchPk);
    expect(row.good_blob).toEqual(new Uint8Array([0, 0xa1, 0xff]));
    expect(row.bad_blob).toEqual(row.good_blob);
    if (typeof row.hex !== "string") throw new Error("expected hex string");
    expect(restoreFormalArtifactBytes(metadata, [{ ordinal: 0, hex: row.hex }])).toEqual(row.good_blob);
    expect(() => restoreFormalArtifactBytes(metadata, [{ ordinal: 0, hex: "GGa1ff1" }])).toThrow("CORRUPT_ARTIFACT_STORAGE");
  });

  it("retains SMALLINT wire evidence via text because automatic integer cast loses trailing data", async () => {
    const db = createDatabase(fakeDatabaseUrl, async () => reply({
      types: [column("native", "UNSIGNED SMALLINT"), column("literal", "VARCHAR")],
      rows: [["1junk", "1junk"]],
    }));
    const [row] = objectRows(await db.$client.execute("SELECT ordinal AS native, CAST(ordinal AS CHAR) AS literal FROM fixture"));
    expect(row.native).toBe(1);
    expect(row.literal).toBe("1junk");
    expect(() => readBoundedInteger(row.literal, 95)).toThrow("READBACK");
  });

  it("propagates server error details, and fails closed on invalid SELECT response shape", async () => {
    let calls = 0;
    const db = createDatabase(fakeDatabaseUrl, async () => ++calls === 1
      ? Response.json({ code: 1062, message: "fixture conflict" }, { status: 409 })
      : reply({ types: [column("id", "BIGINT")] }));
    await expect(db.$client.execute("INSERT INTO fixture VALUES (1)")).rejects.toMatchObject({ status: 409, details: { code: 1062 } });
    await expect(db.$client.execute("SELECT id FROM fixture")).rejects.toBeInstanceOf(DatabaseTransportError);
    expect(calls).toBe(2);
  });
});

// Offline publication model. This runs only against an injected, scripted transport.
// The replies model evidence available to a future repository, not database atomicity.
type Fault = "none" | "duplicate-same" | "duplicate-different" | "chunk-conflict" | "chunk-ack" | "rollback-lost" |
  "token-lost" | "commit-lost-stored" | "commit-lost-absent" | "commit-lost-conflict" |
  "commit-malformed" | "commit-empty-absent" | "invalid-ordinal" | "corrupt-page" | "missing-page" | "extra-page";

function mockWire(packed: Packed, datasetCount: number, fault: Fault) {
  const requests: { phase: string; sqlBytes: number; bodyBytes: number; responseBytes: number }[] = [];
  const tokens = new Set<AbortSignal>();
  let session = "";
  let commitSent = false;
  let rollbackSent = false;
  let offset = 0;
  const fetch: DatabaseFetch = async (input, init) => {
    expect(input).toBe("https://http-fixture.invalid/v1beta/sql");
    if (!init?.body) throw new Error("missing request body");
    const sentSession = new Headers(init.headers).get("TiDB-Session");
    tokens.add(getSignal(init));
    const { query } = JSON.parse(init.body) as { query: string };
    function send(phase: string, payload: object, token: string | null = session) {
      requests.push({ phase, sqlBytes: Buffer.byteLength(query), bodyBytes: Buffer.byteLength(init!.body!), responseBytes: Buffer.byteLength(JSON.stringify(payload)) });
      return reply(payload, token);
    }
    if (query === "BEGIN") {
      expect(sentSession).toBe("");
      expect(new Headers(init.headers).get("TiDB-Isolation-Level")).toBe("REPEATABLE READ");
      session = "session-start";
      return send("begin", {});
    }
    if (query.startsWith("SELECT f.id")) {
      expect(sentSession).toBe("");
      const winner = commitSent || rollbackSent;
      const stored = winner && !["token-lost", "commit-lost-absent", "commit-empty-absent", "rollback-lost", "chunk-ack", "corrupt-page", "missing-page", "extra-page"].includes(fault);
      const disagree = fault === "duplicate-different" || fault === "commit-lost-conflict";
      return send("recovery", identityRow(stored ? disagree ? "0".repeat(64) : packed.metadata.artifactSha256 : null), "session-readonly");
    }
    expect(sentSession).toBe(session);
    const previousSession = session;
    session = `session-${requests.length}`;
    if (query.startsWith("INSERT INTO formal_experiment_batches")) {
      if (fault === "duplicate-same" || fault === "duplicate-different") {
        requests.push({ phase: "header-conflict", sqlBytes: Buffer.byteLength(query), bodyBytes: Buffer.byteLength(init.body), responseBytes: 0 });
        // HTTP error does not replace the previous session token in the SDK.
        session = previousSession;
        return Response.json({ code: 1062, message: "fixture duplicate" }, { status: 409 });
      }
      return send("header", oneHeader);
    }
    if (query.startsWith("INSERT INTO formal_experiment_batch_datasets")) return send("datasets", affected(datasetCount));
    if (query.startsWith("INSERT INTO formal_experiment_artifact_chunks")) {
      if (fault === "token-lost") return send("chunk", affected(1), null);
      if (fault === "chunk-conflict") {
        requests.push({ phase: "chunk-conflict", sqlBytes: Buffer.byteLength(query), bodyBytes: Buffer.byteLength(init.body), responseBytes: 0 });
        session = previousSession;
        return Response.json({ code: 1062, message: "fixture chunk constraint" }, { status: 409 });
      }
      return send("chunk", affected(["chunk-ack", "rollback-lost"].includes(fault) ? 0 : 1));
    }
    if (query.startsWith("SELECT CAST(artifact_byte_count")) return send("header-read", {
      types: [column("byteCount", "VARCHAR"), column("chunkCount", "VARCHAR"), column("artifactSha256", "CHAR")],
      rows: [[String(packed.metadata.byteCount), String(packed.metadata.chunkCount), packed.metadata.artifactSha256]],
    });
    if (query.startsWith("SELECT CAST(dataset_ordinal")) return send("datasets-read", {
      types: [column("ordinal", "VARCHAR"), column("id", "VARCHAR"), column("role", "VARCHAR"), column("case_id", "BIGINT"), column("matrix_id", "BIGINT"), column("input_hash", "CHAR"), column("matrix_hash", "CHAR")],
      rows: datasetRows(datasetCount).map((row) => Object.values(row).map(String)),
    });
    if (query.startsWith("SELECT CAST(chunk_ordinal")) {
      const last = offset + 4 >= packed.metadata.chunkCount;
      expect(query).toMatch(new RegExp(`chunk_ordinal > ${offset - 1} ORDER BY chunk_ordinal LIMIT ${last ? 5 : 4}$`));
      const rows = hexRows(packed.chunks.slice(offset, offset + 4));
      offset += rows.rows.length;
      if (fault === "corrupt-page") rows.rows[0][1] = "G" + rows.rows[0][1].slice(1);
      if (fault === "invalid-ordinal") rows.rows[0][0] += "junk";
      if (fault === "missing-page") rows.rows.pop();
      if (last && fault === "extra-page") rows.rows.push([String(offset), "FF"]);
      return send("chunk-read", rows);
    }
    if (query === "ROLLBACK") {
      rollbackSent = true;
      return send("rollback", {}, fault === "rollback-lost" ? null : session);
    }
    if (query === "COMMIT") {
      commitSent = true;
      if (fault === "commit-malformed") return send("commit", { types: [{ type: "BIGINT" }], rows: [[batchPk]] });
      return send("commit", {}, fault.startsWith("commit-lost") ? null : session);
    }
    throw new Error("unexpected fixture request");
  };
  return { fetch, requests, tokens };
}

function isEmptySession(error: unknown) {
  return error instanceof DatabaseError && error.status === 500 && error.details === null && error.message === "empty session, please try again";
}

async function modelPublish(packed: Packed, datasetCount: number, transport: DatabaseFetch) {
  const acquire = () => createDatabase(fakeDatabaseUrl, transport).$client;
  const tx = await acquire().begin({ isolation: "REPEATABLE READ" });
  let insertingHeader = true;
  async function reconcile(absent: string, matched: string) {
    try {
      const rows = objectRows((await execute(acquire(), sql`SELECT f.id, f.artifact_sha256 FROM (SELECT 1) a LEFT JOIN formal_experiment_batches f ON f.batch_id = ${identity[0]} AND f.environment_ref = ${identity[1]}`)).rows);
      const view = rows[0];
      if (rows.length !== 1 || typeof view.id !== "string" || typeof view.artifact_sha256 !== "string" ||
          !/^[0-9a-f]{64}$/u.test(view.artifact_sha256)) return absent;
      return view.artifact_sha256 === packed.metadata.artifactSha256 ? matched : "CONFLICT";
    } catch {
      return absent;
    }
  }
  try {
    const header = await execute(tx, sql`INSERT INTO formal_experiment_batches (batch_id, environment_ref, artifact_sha256, record_version, artifact_byte_count, chunk_count, status, observed_record_count, tail_byte_count, started_at, completed_at, imported_at, summary_json) VALUES (${identity[0]}, ${identity[1]}, ${packed.metadata.artifactSha256}, 'formal-benchmark-record/v1', ${packed.metadata.byteCount}, ${packed.metadata.chunkCount}, 'complete', 4002, 0, ${stamp}, ${stamp}, ${stamp}, JSON_OBJECT('planned', 2000, 'actual', 2000, 'succeeded', 2000, 'failed', 0, 'incomplete', 0))`);
    insertingHeader = false;
    if (header.rowsAffected !== 1 || header.lastInsertId !== batchPk) throw new Error("ACK");
    const expected = datasetRows(datasetCount);
    const rows = expected.map((row) => sql`(${BigInt(batchPk)}, ${row.ordinal}, ${row.id}, ${row.role}, ${BigInt(row.case_id)}, ${BigInt(row.matrix_id)}, ${row.input_hash}, ${row.matrix_hash})`);
    const datasets = await execute(tx, sql`INSERT INTO formal_experiment_batch_datasets (batch_pk, dataset_ordinal, dataset_id, role, benchmark_case_id, distance_matrix_id, input_hash, matrix_hash) VALUES ${sql.join(rows, sql`, `)}`);
    if (datasets.rowsAffected !== datasetCount) throw new Error("ACK");
    for (const part of packed.chunks) {
      if ((await execute(tx, insertChunk(part))).rowsAffected !== 1) throw new Error("ACK");
    }
    const storedHeader = await execute(tx, sql`SELECT CAST(artifact_byte_count AS CHAR) AS byteCount, CAST(chunk_count AS CHAR) AS chunkCount, artifact_sha256 AS artifactSha256 FROM formal_experiment_batches WHERE id = ${BigInt(batchPk)}`);
    const [manifest] = objectRows(storedHeader.rows).map((row) => ({
      byteCount: readBoundedInteger(row.byteCount, formalArtifactLimits.bytes),
      chunkCount: readBoundedInteger(row.chunkCount, 96),
      artifactSha256: row.artifactSha256,
    }));
    const storedDatasets = await execute(tx, sql`SELECT CAST(dataset_ordinal AS CHAR) AS ordinal, dataset_id AS id, role, benchmark_case_id AS case_id, distance_matrix_id AS matrix_id, input_hash, matrix_hash FROM formal_experiment_batch_datasets WHERE batch_pk = ${BigInt(batchPk)} ORDER BY dataset_ordinal LIMIT 65`);
    const references = objectRows(storedDatasets.rows).map((row) => ({ ...row, ordinal: readBoundedInteger(row.ordinal, 63) }));
    if (storedHeader.rowCount !== 1 || !isDeepStrictEqual(manifest, packed.metadata) || !isDeepStrictEqual(references, expected)) throw new Error("READBACK");
    const readback = [];
    for (let offset = 0; offset < packed.metadata.chunkCount; offset += 4) {
      const remaining = packed.metadata.chunkCount - offset;
      const rows = objectRows((await execute(tx, readPage(offset - 1, remaining <= 4))).rows);
      if (rows.length !== Math.min(remaining, 4)) throw new Error("READBACK");
      for (const { ordinal, hex } of rows) {
        if (typeof hex !== "string") throw new Error("READBACK");
        readback.push({ ordinal: readBoundedInteger(ordinal, 95), hex });
      }
    }
    restoreFormalArtifactBytes(packed.metadata, readback);
  } catch (error) {
    if (isEmptySession(error)) return reconcile("ROLLBACK_UNKNOWN", "REPLAYED");
    try { await tx.rollback(); }
    catch { return reconcile("ROLLBACK_UNKNOWN", "REPLAYED"); }
    if (insertingHeader && error instanceof DatabaseError && String(error.details?.code) === "1062")
      return reconcile("CONFLICT", "REPLAYED");
    return "ROLLED_BACK";
  }
  try { await tx.commit(); }
  catch { return reconcile("COMMIT_UNKNOWN", "REPLAYED"); }
  return reconcile("COMMIT_UNKNOWN", "APPENDED");
}

describe("formal storage publication over the installed HTTP session", () => {
  it.each([
    ["none", "APPENDED", 1, 0],
    ["duplicate-same", "REPLAYED", 0, 1],
    ["duplicate-different", "CONFLICT", 0, 1],
    ["chunk-conflict", "ROLLED_BACK", 0, 1],
    ["chunk-ack", "ROLLED_BACK", 0, 1],
    ["rollback-lost", "ROLLBACK_UNKNOWN", 0, 1],
    ["token-lost", "ROLLBACK_UNKNOWN", 0, 0],
    ["commit-lost-stored", "REPLAYED", 1, 0],
    ["commit-lost-absent", "COMMIT_UNKNOWN", 1, 0],
    ["commit-lost-conflict", "CONFLICT", 1, 0],
    ["commit-malformed", "REPLAYED", 1, 0],
    ["commit-empty-absent", "COMMIT_UNKNOWN", 1, 0],
    ["invalid-ordinal", "ROLLED_BACK", 0, 1],
    ["corrupt-page", "ROLLED_BACK", 0, 1],
    ["missing-page", "ROLLED_BACK", 0, 1],
    ["extra-page", "ROLLED_BACK", 0, 1],
  ] as const)("models %s as %s with no retry", async (fault, result, commits, rollbacks) => {
    const input = chunkFormalArtifact(Uint8Array.from([1, 2, 3, 255, 0]));
    const wire = mockWire(input, 1, fault);
    expect(await modelPublish(input, 1, wire.fetch)).toBe(result);
    const phases = wire.requests.map(({ phase }) => phase);
    expect(phases.filter((phase) => phase === "begin")).toHaveLength(1);
    expect(phases.filter((phase) => phase === "header" || phase === "header-conflict")).toHaveLength(1);
    expect(phases.filter((phase) => phase === "commit")).toHaveLength(commits);
    expect(phases.filter((phase) => phase === "rollback")).toHaveLength(rollbacks);
    expect(wire.tokens.size).toBe(wire.requests.length);
  });

  it("captures SQL, JSON and response sizes for 96 chunks and 64 dataset references", async () => {
    const input = chunkFormalArtifact(new Uint8Array(formalArtifactLimits.bytes).fill(0xff));
    const wire = mockWire(input, 64, "none");
    expect(await modelPublish(input, 64, wire.fetch)).toBe("APPENDED");
    expect(input.metadata.chunkCount).toBe(96);
    const chunks = wire.requests.filter(({ phase }) => phase === "chunk");
    const pages = wire.requests.filter(({ phase }) => phase === "chunk-read");
    expect(chunks).toHaveLength(96);
    expect(pages).toHaveLength(24);
    expect(Math.max(...chunks.map(({ sqlBytes }) => sqlBytes))).toBe(formalArtifactChunkBytes * 2 + 117);
    expect(Math.max(...chunks.map(({ bodyBytes }) => bodyBytes))).toBe(formalArtifactChunkBytes * 2 + 129);
    expect(wire.requests).toHaveLength(127);
    expect(Math.max(...pages.map(({ responseBytes }) => responseBytes))).toBe(1_048_738);
    expect(chunks.reduce((total, { bodyBytes }) => total + bodyBytes, 0)).toBe(25_178_198);
    expect(pages.reduce((total, { responseBytes }) => total + responseBytes, 0)).toBe(25_169_702);
    expect(wire.requests.find(({ phase }) => phase === "datasets")?.bodyBytes).toBe(18_530);
  });
});
