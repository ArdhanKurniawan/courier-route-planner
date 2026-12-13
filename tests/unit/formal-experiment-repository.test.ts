import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as readDetail } from "@/app/api/formal-experiments/detail/route";
import { createFormalExperimentService } from "@/application/optimization/formal-experiment-service";
import { createDatabase, getDatabase } from "@/db/client";
import { createFormalExperimentRepository } from "@/db/repositories/formal-experiment-repository";
import { formalArtifactLimits, parseFormalBenchmarkArtifact } from "@/lib/validation/formal-benchmark-artifact";
import { buildFormalBenchmarkSchedule } from "@/lib/validation/formal-benchmark-plan";
import { serializeFormalHistoryDetail } from "@/lib/http/formal-history-api";
import { requireAdmin } from "@/lib/security/admin";
import { formalHistoryDetailLimits } from "@/lib/validation/formal-history";
import { artifact } from "../fixtures/formal-benchmark-artifact";
import { frozenOptimizationFixture } from "../fixtures/frozen-optimization";
import { fakeDatabaseUrl, type DatabaseFetch } from "../fixtures/tidb-http";

vi.mock("@/lib/security/admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/db/client")>()),
  getDatabase: vi.fn(),
}));

function entryFrom(bytes: Buffer) {
  const { history } = parseFormalBenchmarkArtifact(bytes);
  return {
    rawBytes: Uint8Array.from(bytes),
    artifactSha256: createHash("sha256").update(bytes).digest("hex"),
    history: { ...history, evidence: "snapshot-and-routes-verified" as const },
  };
}

async function fixture() {
  return entryFrom(Buffer.from((await artifact()).map((record) => JSON.stringify(record)).join("\r\n") + "\r\n"));
}

async function sizedWebFixture(bytes: number) {
  const [header, ...records] = await artifact({ interrupt: true });
  const remainder = records
    .filter((record) => record.type === "attempt-start" || (record.type === "attempt" && record.status === "succeeded"))
    .map((record) => JSON.stringify(record)).join("\r\n") + "\r\n";
  const text = JSON.stringify(header).padEnd(bytes - Buffer.byteLength(remainder) - 2) + "\r\n" + remainder;
  return entryFrom(Buffer.from(text));
}

async function stressFixtureLines(datasetCount: number, repetitions: number) {
  const [header, start, outcome] = await artifact();
  if (header.type !== "batch" || start.type !== "attempt-start" || outcome.type !== "attempt")
    throw Error("Unexpected fixture records");
  const datasets = Array.from({ length: datasetCount }, (_, index) => ({
    ...header.plan.datasets[0],
    datasetId: ("dataset-" + index).padEnd(64, "x"),
    benchmarkCaseId: String(BigInt("9007199254740993") + BigInt(index)),
    distanceMatrixId: String(BigInt("9007199254741093") + BigInt(index)),
    inputHash: (index + 100).toString(16).padStart(64, "0"),
    matrixHash: (index + 200).toString(16).padStart(64, "0"),
  }));
  const plan = { ...header.plan, warmups: 0, repetitions, datasets };
  const schedule = buildFormalBenchmarkSchedule(plan);
  const byId = new Map(datasets.map((dataset) => [dataset.datasetId, dataset]));
  const headerRecord = {
    ...header, plan, schedule,
    datasets: datasets.map(({ datasetId }) => ({ ...header.datasets[0], datasetId })),
  };
  const events = schedule.flatMap((slot) => {
    const { benchmarkCaseId, distanceMatrixId, inputHash, matrixHash } = byId.get(slot.datasetId)!;
    const identity = { ...slot, benchmarkCaseId, distanceMatrixId, inputHash, matrixHash };
    return [{ ...start, ...identity }, { ...outcome, ...identity }];
  });
  return {
    header: JSON.stringify(headerRecord),
    events: events.map((record) => JSON.stringify(record)),
  };
}

async function maximumProjectionFixture(datasetCount: number, repetitions: number) {
  const { header, events } = await stressFixtureLines(datasetCount, repetitions);
  return entryFrom(Buffer.from([header, ...events].join("\n")));
}

async function maximumFixture() {
  const { header, events: lines } = await stressFixtureLines(64, 8);
  const headerLine = header.padEnd(5_000_000, " ") + "\r\n";
  const tail = '{"type":"sum';
  const remaining = formalArtifactLimits.bytes - headerLine.length - tail.length;
  const width = Math.floor(remaining / lines.length);
  const padded = lines.map((line, index) =>
    line.padEnd(width - 2 + (index < remaining % lines.length ? 1 : 0), " ") + "\r\n");
  return entryFrom(Buffer.from(headerLine + padded.join("") + tail));
}

const pk = "9223372036854775807";
const utc = (value: string | null) => value?.replace("T", " ").slice(0, -1) ?? null;

type Fault = "none" | "absent" | "corrupt" | "source" | "ack" | "token" | "rollback" | "commit" |
  "duplicate" | "bad-ordinal" | "missing" | "extra" | "wrong-length" | "wrong-digest" |
  "wrong-reference" | "wrong-counter" | "bad-utc" | "short-utc" | "wrong-identity" |
  "malformed-commit" | "unavailable-read" | "duplicate-chunk" | "out-of-order" | "invalid-error-code" |
  "counter-mismatch" | "no-sources" | "null-source-envelope" | "wrong-source-type";

function wire(entry: Awaited<ReturnType<typeof fixture>>, fault: Fault = "none", initiallyPublished = false) {
  const requests: { sql: string; token: string | null; size: number; responseSize: number }[] = [];
  const history = entry.history;
  const metadata = {
    id: pk,
    batchId: history.identity.batchId,
    environmentRef: history.identity.environmentRef,
    artifactSha256: entry.artifactSha256,
    recordVersion: "formal-benchmark-record/v1",
    byteCount: String(entry.rawBytes.length),
    chunkCount: String(Math.ceil(entry.rawBytes.length / 131072)),
    observedRecords: String(history.observedRecords),
    tailBytes: String(history.tailBytes),
    status: history.status,
    startedAt: utc(history.startedAt),
    completedAt: utc(history.completedAt),
    importedAt: "2026-11-29 07:23:12.310",
    summary: JSON.stringify(history.counts),
  };
  const parts: string[] = [];
  for (let offset = 0; offset < entry.rawBytes.length; offset += 131072)
    parts.push(Buffer.from(entry.rawBytes.subarray(offset, offset + 131072)).toString("hex"));
  const sources = history.plan.datasets.map((dataset) => ({
    benchmarkCaseId: dataset.benchmarkCaseId,
    distanceMatrixId: dataset.distanceMatrixId,
    ownerId: fault === "source" ? "99" : dataset.benchmarkCaseId,
    caseInputHash: dataset.inputHash,
    matrixInputHash: dataset.inputHash,
    storedMatrixHash: dataset.matrixHash,
  }));
  let published = initiallyPublished;
  let nextToken = 0;
  const fetch: DatabaseFetch = async (url, init) => {
    expect(url).toBe("https://http-fixture.invalid/v1beta/sql");
    const headers = new Headers(init?.headers);
    const token = headers.get("TiDB-Session");
    const { query: sql } = JSON.parse(init?.body ?? "{}") as { query: string };
    const request = { sql, token, size: Buffer.byteLength(init?.body ?? ""), responseSize: 0 };
    requests.push(request);
    const response = (payload: object = {}, session: string | null = `fixture-${++nextToken}`, status = 200) => {
      request.responseSize = Buffer.byteLength(JSON.stringify(payload));
      return Response.json(payload, { status, headers: session ? { "TiDB-Session": session } : {} });
    };
    const rows = (template: Record<string, string | null>, values: (string | null)[][]) =>
      response({ types: Object.keys(template).map((name) => ({ name, type: "VARCHAR" })), rows: values });
    const noRows = () => rows(metadata, [Object.keys(metadata).map(() => null)]);
    if (sql === "BEGIN") {
      expect(headers.get("TiDB-Isolation-Level")).toBe("REPEATABLE READ");
      return response();
    }
    if (sql === "ROLLBACK") {
      if (fault === "duplicate") published = true;
      return fault === "rollback" ? response({}, null) : response();
    }
    if (sql === "COMMIT") {
      published = fault !== "absent";
      if (fault === "malformed-commit") return response({ rowsAffected: "0" });
      return fault === "commit" ? response({}, null) : response();
    }
    const compact = sql.trim().replaceAll("`", "").replace(/^insert into/iu, "INSERT INTO");
    if (compact.startsWith("INSERT INTO formal_experiment_batches")) {
      if (fault === "duplicate") return response({ code: 1062, message: "fixture duplicate" }, token, 409);
      if (fault === "invalid-error-code") return response({ code: { toString: "fixture" } }, token, 409);
      const dates = compact.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}/gu);
      expect(dates?.[0]).toBe(metadata.startedAt);
      metadata.importedAt = dates!.at(-1)!;
      return response({ rowsAffected: 1, sLastInsertID: pk });
    }
    if (compact.startsWith("INSERT INTO formal_experiment_batch_datasets")) return response({ rowsAffected: sources.length });
    if (compact.startsWith("INSERT INTO formal_experiment_artifact_chunks")) {
      const bound = compact.match(/\((\d+), (\d+), 0x([a-f0-9]+)\)$/iu);
      expect(bound?.[1]).toBe(pk);
      expect(bound?.[3]).toBe(parts[Number(bound?.[2])]);
      if (fault === "token") return response({ rowsAffected: 1 }, null);
      return response({ rowsAffected: ["ack", "rollback"].includes(fault) ? 0 : 1 });
    }
    if (compact.includes("FROM formal_experiment_batch_datasets")) {
      const mapped = history.plan.datasets.map((dataset, ordinal) => ({
        ordinal: String(ordinal),
        datasetId: dataset.datasetId,
        role: dataset.role,
        inputHash: dataset.inputHash,
        matrixHash: dataset.matrixHash,
        ...sources[ordinal],
        ...(fault === "wrong-reference" ? { datasetId: "unexpected" } : {}),
      }));
      if (fault === "no-sources") {
        const types = Object.keys(mapped[0]).map((name) => ({ name, type: "VARCHAR" }));
        return compact.includes("AS web_rows ON TRUE")
          ? rows(mapped[0], [Object.keys(mapped[0]).map(() => null)])
          : response({ types });
      }
      if (fault === "null-source-envelope")
        return response({ types: Object.keys(mapped[0]).map((name) => ({ name, type: "VARCHAR" })), rows: null });
      if (fault === "wrong-source-type")
        return response({
          types: Object.keys(mapped[0]).map((name) => ({ name, type: name === "ordinal" ? "INT" : "VARCHAR" })),
          rows: mapped.map(Object.values),
        });
      return rows(mapped[0], mapped.map(Object.values));
    }
    if (compact.startsWith("SELECT") && compact.includes("FROM formal_experiment_artifact_chunks")) {
      const after = Number(compact.match(/chunk_ordinal > (-?\d+)/u)?.[1]);
      const limit = Number(compact.match(/LIMIT (\d+)(?:\s*\)|$)/u)?.[1]);
      expect(compact).toContain("OCTET_LENGTH(payload) BETWEEN 1 AND 131072");
      expect(compact).toContain("CAST(HEX(payload) AS CHAR)");
      const result = parts.slice(after + 1, after + 1 + limit).map((hex, offset) => [
        fault === "bad-ordinal" ? "0junk" : String(after + offset + 1),
        fault === "corrupt" && published ? `GG${hex.slice(2)}` : hex,
      ]);
      if (fault === "missing") result.pop();
      if (fault === "extra") result.push([String(after + result.length + 1), "AB"]);
      if (fault === "wrong-length") result[0][1] += "00";
      if (fault === "wrong-digest") result[0][1] = "00" + result[0][1].slice(2);
      if (fault === "duplicate-chunk") result[1][0] = result[0][0];
      if (fault === "out-of-order") result.reverse();
      if (result.length === 0) {
        return compact.includes("AS web_rows ON TRUE")
          ? rows({ ordinal: "", hex: "" }, [[null, null]])
          : response({ types: [{ name: "ordinal", type: "VARCHAR" }, { name: "hex", type: "VARCHAR" }] });
      }
      return rows({ ordinal: "", hex: "" }, result);
    }
    if (compact.includes("formal_experiment_batches")) {
      if (fault === "unavailable-read" && published) throw Error("Fixture read unavailable");
      if (!compact.includes("ORDER BY")) {
        expect(compact).toContain("ON b.batch_id =");
        expect(compact).toContain("AND b.environment_ref =");
        if (!compact.includes(history.identity.environmentRef)) return noRows();
      }
      if (fault === "short-utc") metadata.importedAt = "2026-11-29 07:23:12";
      if (fault === "wrong-counter") metadata.observedRecords = "1junk";
      if (fault === "counter-mismatch") metadata.observedRecords = String(history.observedRecords + 1);
      if (fault === "bad-utc") metadata.startedAt = "2026-02-30 01:01:01.001";
      if (fault === "wrong-identity") metadata.batchId = "unrelated";
      if (compact.includes("ORDER BY") && !published) return noRows();
      return token || published ? rows(metadata, [Object.values(metadata)]) : noRows();
    }
    if (compact.includes("LEFT JOIN (distance_matrices")) return rows(sources[0], sources.map(Object.values));
    throw Error("Unexpected mock request");
  };
  return { requests, fetch, repo: createFormalExperimentRepository(() => createDatabase(fakeDatabaseUrl, fetch)) };
}

describe("physical formal experiment repository via installed HTTP driver", () => {
  it("preserves exact bytes and requires independent full readback after commit", async () => {
    const entry = await fixture();
    const { repo, requests } = wire(entry);
    await expect(repo.findByExecution(entry.history.identity)).resolves.toBeNull();
    await expect(repo.append(entry)).resolves.toBeUndefined();
    const commit = requests.findIndex(({ sql }) => sql === "COMMIT");
    expect(requests.slice(0, commit).filter(({ sql }) => sql.includes("OCTET_LENGTH(payload)"))).toHaveLength(1);
    expect(requests.slice(commit + 1).filter(({ sql }) => sql.includes("OCTET_LENGTH(payload)"))).toHaveLength(1);
    expect(requests[commit + 1].token).toBeFalsy();
    expect(await repo.findByExecution(entry.history.identity)).toEqual(entry);
    const before = requests.length;
    const history = await repo.list(25);
    expect(history).toEqual([{
      identity: entry.history.identity, evidence: "preliminary", status: "complete",
      startedAt: entry.history.startedAt, completedAt: entry.history.completedAt, counts: entry.history.counts,
    }]);
    expect(requests.slice(before)).toHaveLength(1);
    expect(requests.at(-1)?.sql).toMatch(/ORDER BY id DESC LIMIT 25/u);
    expect(requests.at(-1)?.sql).not.toContain("HEX(payload)");
  });

  it.each([
    ["absent", "COMMIT_UNKNOWN", 1, 0],
    ["corrupt", "COMMIT_UNKNOWN", 1, 0],
    ["commit", "COMMIT_UNKNOWN", 1, 0],
    ["source", "SNAPSHOT_MISMATCH", 0, 1],
    ["ack", "UNAVAILABLE", 0, 1],
    ["token", "ROLLBACK_UNKNOWN", 0, 0],
    ["rollback", "ROLLBACK_UNKNOWN", 0, 1],
    ["duplicate", "CONFLICT", 0, 1],
    ["bad-ordinal", "UNAVAILABLE", 0, 1],
    ["missing", "UNAVAILABLE", 0, 1],
    ["extra", "UNAVAILABLE", 0, 1],
    ["wrong-length", "UNAVAILABLE", 0, 1],
    ["wrong-digest", "UNAVAILABLE", 0, 1],
    ["wrong-reference", "UNAVAILABLE", 0, 1],
    ["wrong-counter", "UNAVAILABLE", 0, 1],
    ["bad-utc", "UNAVAILABLE", 0, 1],
    ["wrong-identity", "UNAVAILABLE", 0, 1],
    ["malformed-commit", "COMMIT_UNKNOWN", 1, 0],
    ["unavailable-read", "COMMIT_UNKNOWN", 1, 0],
    ["invalid-error-code", "UNAVAILABLE", 0, 1],
  ] as const)("handles %s without retry", async (fault, code, commits, rollbacks) => {
    const entry = await fixture();
    const { repo, requests } = wire(entry, fault);
    await expect(repo.append(entry)).rejects.toMatchObject({ code });
    expect(requests.filter(({ sql }) => sql === "BEGIN")).toHaveLength(1);
    expect(requests.filter(({ sql }) => sql === "COMMIT")).toHaveLength(commits);
    expect(requests.filter(({ sql }) => sql === "ROLLBACK")).toHaveLength(rollbacks);
  });

  it("rejects externally supplied digest and history before acquiring a connection", async () => {
    const entry = await fixture();
    const { repo, requests } = wire(entry);
    await expect(repo.append({ ...entry, artifactSha256: "a".repeat(64) })).rejects.toMatchObject({ code: "UNAVAILABLE" });
    await expect(repo.append({ ...entry, history: { ...entry.history, status: "partial" } })).rejects.toMatchObject({ code: "UNAVAILABLE" });
    expect(requests).toEqual([]);
  });

  it("rejects an out-of-policy history limit and noncanonical execution key before any request", async () => {
    const entry = await fixture();
    const { repo, requests } = wire(entry);
    await expect(repo.list(26)).rejects.toMatchObject({ code: "UNAVAILABLE" });
    await expect(repo.findByExecution({
      ...entry.history.identity, environmentRef: entry.history.identity.environmentRef.toUpperCase(),
    })).rejects.toMatchObject({ code: "UNAVAILABLE" });
    expect(requests).toEqual([]);
  });

  it("scopes execution to both fields and normalizes whole-second UTC readback", async () => {
    const entry = await fixture();
    const { repo } = wire(entry, "short-utc", true);
    await expect(repo.findByExecution(entry.history.identity)).resolves.toEqual(entry);
    await expect(repo.findByExecution({
      ...entry.history.identity, environmentRef: "210c52d1-32a2-4fad-877e-ca5e58d8a12e",
    })).resolves.toBeNull();
  });

  it.each(["duplicate", "commit", "malformed-commit"] as const)(
    "reconciles %s with a validated winner through the service, without a second write",
    async (fault) => {
      const entry = await fixture();
      const { repo, requests } = wire(entry, fault);
      const { archived, matrix } = frozenOptimizationFixture();
      const service = createFormalExperimentService({
        repository: repo, cases: { findById: async () => archived }, matrices: { findById: async () => matrix },
      });
      await expect(service.importArtifact(entry.rawBytes)).resolves.toMatchObject({
        outcome: "replayed", artifactSha256: entry.artifactSha256,
      });
      expect(requests.filter(({ sql }) => sql === "BEGIN")).toHaveLength(1);
    },
  );

  it("conflicts if the completed artifact follows a previously stored partial prefix", async () => {
    const records = await artifact();
    const complete = entryFrom(Buffer.from(records.map((record) => JSON.stringify(record)).join("\n") + "\n"));
    const prefix = entryFrom(Buffer.from(JSON.stringify(records[0]) + "\n"));
    const { repo, requests } = wire(prefix, "none", true);
    const { archived, matrix } = frozenOptimizationFixture();
    const service = createFormalExperimentService({
      repository: repo, cases: { findById: async () => archived }, matrices: { findById: async () => matrix },
    });
    await expect(service.importArtifact(complete.rawBytes)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(requests.every(({ sql }) => sql.trim().startsWith("SELECT"))).toBe(true);
  });

  it("round-trips 128 KiB + 1 bytes exactly, including CRLF and a partial record", async () => {
    const [header] = await artifact();
    const entry = entryFrom(Buffer.from(JSON.stringify(header).padEnd(131_070, " ") + "\r\n{"));
    const { repo, requests } = wire(entry);
    await repo.append(entry);
    expect((await repo.findByExecution(entry.history.identity))?.rawBytes).toEqual(entry.rawBytes);
    expect(requests.filter(({ sql }) => /^insert into \x60formal_experiment_artifact_chunks/iu.test(sql))).toHaveLength(2);
  });

  it.each(["duplicate-chunk", "out-of-order"] as const)("rejects a %s chunk page before commit", async (fault) => {
    const [header] = await artifact();
    const entry = entryFrom(Buffer.from(JSON.stringify(header).padEnd(131_070, " ") + "\r\n{"));
    const { repo, requests } = wire(entry, fault);
    await expect(repo.append(entry)).rejects.toMatchObject({ code: "UNAVAILABLE" });
    expect(requests.some(({ sql }) => sql === "ROLLBACK")).toBe(true);
    expect(requests.some(({ sql }) => sql === "COMMIT")).toBe(false);
  });

  it("preserves a UTF-8 sequence split across chunks and an untouched trailing prefix", async () => {
    const [header] = await artifact();
    if (header.type !== "batch") throw Error("Unexpected fixture");
    const contents = JSON.stringify({ ...header, environment: { ...header.environment, cpuModels: ["é"] } });
    const padding = " ".repeat(131_071 - Buffer.byteLength(contents.slice(0, contents.indexOf("é"))));
    const entry = entryFrom(Buffer.from(padding + contents + '\r\n{"type":"sum'));
    expect(entry.rawBytes[131_071]).toBe(0xc3);
    expect(entry.rawBytes[131_072]).toBe(0xa9);
    const { repo } = wire(entry);
    await repo.append(entry);
    const result = await repo.findByExecution(entry.history.identity);
    expect(result?.rawBytes).toEqual(entry.rawBytes);
    expect(result?.history).toMatchObject({ status: "partial", tailBytes: 12 });
  });

  it("bounds the actual driver workload for a valid 12 MiB artifact and 64 dataset references", async () => {
    const entry = await maximumFixture();
    expect(entry.rawBytes.length).toBe(12_582_912);
    const { repo, requests } = wire(entry);
    await repo.append(entry);
    const inserts = requests.filter(({ sql }) => /^insert into \x60formal_experiment_artifact_chunks/iu.test(sql));
    const pages = requests.filter(({ sql }) => sql.includes("OCTET_LENGTH(payload)"));
    expect(inserts).toHaveLength(96);
    expect(pages).toHaveLength(48);
    expect(pages.filter(({ sql }) => sql.endsWith("LIMIT 5"))).toHaveLength(2);
    expect(requests).toHaveLength(153);
    expect(requests.findIndex(({ sql }) => sql === "COMMIT")).toBe(126);
    expect({
      largestChunkRequest: Math.max(...inserts.map(({ size }) => size)),
      largestChunkResponse: Math.max(...pages.map(({ responseSize }) => responseSize)),
      totalChunkRequests: inserts.reduce((total, { size }) => total + size, 0),
      allChunkResponses: pages.reduce((total, { responseSize }) => total + responseSize, 0),
    }).toEqual({
      largestChunkRequest: 262_281,
      largestChunkResponse: 1_048_704,
      totalChunkRequests: 25_178_966,
      allChunkResponses: 50_337_772,
    });
  }, 30_000);
});

describe("bounded formal history detail through the installed TiDB driver", () => {
  const context = {
    NODE_ENV: "production",
    APP_ENV: "testing",
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_TARGET_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "testing",
    DATABASE_URL: fakeDatabaseUrl.replace(/_dev$/u, "_testing"),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("Unmocked network request"); }));
    for (const [key, value] of Object.entries(context)) vi.stubEnv(key, value);
    vi.mocked(requireAdmin).mockResolvedValue({ environment: "testing" } as Awaited<ReturnType<typeof requireAdmin>>);
  });

  afterEach(() => {
    expect(globalThis.fetch).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function get(history: Awaited<ReturnType<typeof fixture>>["history"], transport: DatabaseFetch, environmentRef = history.identity.environmentRef) {
    vi.mocked(getDatabase).mockImplementation((signal) => createDatabase(context.DATABASE_URL, transport, signal));
    const query = new URLSearchParams({ batchId: history.identity.batchId, environmentRef });
    return readDetail(new Request("https://testing.example.test/api/formal-experiments/detail?" + query));
  }

  it.each([
    { label: "small", bytes: 0, queries: 3 },
    { label: "two chunks", bytes: 131_073, queries: 3 },
    { label: "5 MiB", bytes: 5 * 1024 * 1024, queries: 12 },
  ])("reads $label without a solver, writes or per-source queries", async ({ label, bytes, queries }) => {
    const entry = bytes ? await sizedWebFixture(bytes) : await fixture();
    if (bytes) expect(entry.rawBytes.byteLength).toBe(bytes);
    const { requests, fetch } = wire(entry, "none", true);
    const response = await get(entry.history, fetch);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.text();
    const { data } = JSON.parse(body);
    expect(data).toMatchObject({
      identity: entry.history.identity,
      evidence: "snapshot-and-routes-verified",
      counts: entry.history.counts,
      status: bytes ? "partial" : "complete",
      algorithmVersion: "nn-two-opt/v1",
      timingKind: entry.history.environment.timer.source,
    });
    expect(data.datasets[0]).toMatchObject({
      benchmarkCaseId: entry.history.plan.datasets[0].benchmarkCaseId,
      distanceMatrixId: entry.history.plan.datasets[0].distanceMatrixId,
      inputHash: entry.history.plan.datasets[0].inputHash,
      matrixHash: entry.history.plan.datasets[0].matrixHash,
      actualOrderCount: entry.history.datasets[0].source.actualOrderCount,
    });
    expect(data.attempts[0].elapsedMs).toBe(0);
    if (bytes) expect(data.attempts[1]).toMatchObject({ status: "unknown", elapsedMs: null, result: null });
    expect(body).not.toMatch(/"route"|"nodeOrder"|"coordinates"|"environment"|"cpuModels"|"nodeVersion"|"rawBytes"|"artifactSha256"|fixture_password/u);
    const responseBytes = Buffer.byteLength(body);
    expect(responseBytes).toBeLessThanOrEqual(formalHistoryDetailLimits.responseBytes);
    expect(requests).toHaveLength(queries);
    expect(requests.filter(({ sql }) => sql.includes("FROM formal_experiment_batch_datasets"))).toHaveLength(1);
    expect(requests.every(({ sql }) => /^\s*SELECT\b/u.test(sql))).toBe(true);
    console.info(`Offline detail ${label}: ${queries} SELECT, ${responseBytes} response bytes`);
  }, 20_000);

  it("uses the complete identity even when a different execution has the same label", async () => {
    const entry = await fixture();
    const { requests, fetch } = wire(entry, "none", true);
    const response = await get(entry.history, fetch, "210c52d1-32a2-4fad-877e-ca5e58d8a12e");
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("NOT_FOUND");
    expect(requests).toHaveLength(1);
  });

  it("reads multiple frozen source references in the same batched query", async () => {
    const entry = await maximumProjectionFixture(3, 2);
    const { requests, fetch } = wire(entry, "none", true);
    const response = await get(entry.history, fetch);
    expect(response.status).toBe(200);
    expect((await response.json()).data.datasets).toHaveLength(3);
    expect(requests).toHaveLength(3);
    expect(requests.filter(({ sql }) => sql.includes("FROM formal_experiment_batch_datasets"))).toHaveLength(1);
  });

  it.each([
    "wrong-digest", "wrong-length", "bad-ordinal", "missing", "extra",
    "counter-mismatch", "wrong-reference", "source", "bad-utc", "no-sources",
  ] as const)("classifies proven %s corruption and preserves legacy lookup semantics", async (fault) => {
    const entry = await fixture();
    const { requests, fetch, repo } = wire(entry, fault, true);
    const response = await get(entry.history, fetch);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("CORRUPT_HISTORY");
    await expect(repo.findByExecution(entry.history.identity)).rejects.toMatchObject({ code: "UNAVAILABLE" });
    expect(requests.every(({ sql }) => /^\s*SELECT\b/u.test(sql))).toBe(true);
  });

  it("rejects invalid JSONL with matching stored hash instead of returning projected data", async () => {
    const entry = await fixture();
    entry.rawBytes[0] = "[".charCodeAt(0);
    const digestMatches = { ...entry, artifactSha256: createHash("sha256").update(entry.rawBytes).digest("hex") };
    const { requests, fetch } = wire(digestMatches, "none", true);
    const response = await get(entry.history, fetch);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("CORRUPT_HISTORY");
    expect(requests).toHaveLength(3);
  });

  it("reports transport failure as unavailable and does not retry", async () => {
    const entry = await fixture();
    const { requests, fetch } = wire(entry, "unavailable-read", true);
    const response = await get(entry.history, fetch);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("UNAVAILABLE");
    expect(requests).toHaveLength(1);
  });

  it.each(["null-source-envelope", "wrong-source-type"] as const)("treats malformed transport %s as unavailable even after a valid header", async (fault) => {
    const entry = await fixture();
    const { requests, fetch } = wire(entry, fault, true);
    const response = await get(entry.history, fetch);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("UNAVAILABLE");
    expect(requests).toHaveLength(2);
  });

  it("stops before scheduling a chunk query at the monotonic deadline", async () => {
    const entry = await fixture();
    const { requests, fetch } = wire(entry, "none", true);
    const timer = vi.spyOn(performance, "now").mockReturnValue(0);
    const transport: DatabaseFetch = async (input, init) => {
      const response = await fetch(input, init);
      if (requests.length === 2) timer.mockReturnValue(20_000);
      return response;
    };
    const response = await get(entry.history, transport);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("UNAVAILABLE");
    expect(requests).toHaveLength(2);
  });

  it.each([
    { sources: 64, repetitions: 31, attempts: 1984 },
    { sources: 50, repetitions: 40, attempts: 2000 },
  ])("keeps the full valid $sources-source/$attempts-attempt projection within 1 MiB", async ({ sources, repetitions, attempts }) => {
    const { history } = await maximumProjectionFixture(sources, repetitions);
    const body = serializeFormalHistoryDetail(history);
    const { data } = JSON.parse(body);
    expect(data.datasets).toHaveLength(sources);
    expect(data.attempts).toHaveLength(attempts);
    const bytes = Buffer.byteLength(body);
    expect(bytes).toBeLessThanOrEqual(formalHistoryDetailLimits.responseBytes);
    console.info(`Offline projection ${sources} sources/${attempts} attempts: ${bytes} bytes`);
  }, 20_000);
});
