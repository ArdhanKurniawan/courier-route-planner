// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as historyRoute from "@/app/api/formal-experiments/route";
import * as detailRoute from "@/app/api/formal-experiments/detail/route";
import { createDatabase, getDatabase } from "@/db/client";
import { HttpError } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";
import type { DatabaseFetch } from "../fixtures/tidb-http";

vi.mock("@/lib/security/admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/db/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/db/client")>()),
  getDatabase: vi.fn(),
}));

const url = "https://testing.example.test/api/formal-experiments";
const databaseUrl = "mysql://fixture_user:fixture_password@fixture.invalid/courier_route_planner_testing";
const context = {
  NODE_ENV: "production",
  APP_ENV: "testing",
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_TARGET_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "testing",
  DATABASE_URL: databaseUrl,
};
const counts = { planned: 3, actual: 1, succeeded: 0, failed: 1, incomplete: 2 };
const columns = [
  "id", "batchId", "environmentRef", "artifactSha256", "recordVersion", "byteCount",
  "chunkCount", "observedRecords", "tailBytes", "status", "startedAt", "completedAt",
  "importedAt", "summary",
];

function executionRef(number: number) {
  return `70af8c50-2e9d-47f3-8ec7-${String(number).padStart(12, "0")}`;
}

function batch(number: number) {
  return [
    String(BigInt("9007199254740993") + BigInt(number)), "shared-label", executionRef(number),
    "a".repeat(64), "formal-benchmark-record/v1", "4930", "1", "2", "0", "partial",
    "2026-11-29 07:23:12.310", null, "2026-11-29 07:28:12.310", JSON.stringify(counts),
  ];
}

function wireRows(rows: (string | null)[][], target = databaseUrl) {
  const fetch = vi.fn<DatabaseFetch>(async () => Response.json({
    types: columns.map((name) => ({ name, type: "VARCHAR" })),
    rows,
  }, { headers: { "TiDB-Session": "fixture-session" } }));
  vi.mocked(getDatabase).mockImplementation((signal) => createDatabase(target, fetch, signal));
  return fetch;
}

function get(query = "") {
  // Deployment-like headers never grant authority.
  return historyRoute.GET(new Request(url + query, {
    headers: { "x-vercel-env": "preview", "x-vercel-git-commit-ref": "testing" },
  }));
}

const detailQuery = "?batchId=shared-label&environmentRef=" + executionRef(1);
const productionDatabaseUrl = databaseUrl.replace(/_testing$/u, "_production");

function useProductionEnvironment() {
  vi.stubEnv("APP_ENV", "production");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
  vi.stubEnv("DATABASE_URL", productionDatabaseUrl);
  vi.mocked(requireAdmin).mockResolvedValue({ environment: "production" } as Awaited<ReturnType<typeof requireAdmin>>);
}

function getDetail(query = detailQuery, method = "GET") {
  return detailRoute.GET(new Request(url + "/detail" + query, { method }));
}

function expectPrivate(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-type")).toContain("application/json");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("Unmocked network request"); }));
  for (const [name, value] of Object.entries(context)) vi.stubEnv(name, value);
  vi.mocked(requireAdmin).mockResolvedValue({ environment: "testing" } as Awaited<ReturnType<typeof requireAdmin>>);
});

afterEach(() => {
  expect(globalThis.fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("formal history list API", () => {
  it("reads only the bound Production database for an admin on main", async () => {
    useProductionEnvironment();
    const fetch = wireRows([batch(1)], productionDatabaseUrl);
    const response = await historyRoute.GET(new Request("https://production.example.test/api/formal-experiments"));
    expectPrivate(response, 200);
    expect(await response.json()).toMatchObject({ data: [{ identity: { environmentRef: executionRef(1) } }] });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects a Testing database in Production before acquiring a connection", async () => {
    useProductionEnvironment();
    vi.stubEnv("DATABASE_URL", databaseUrl);
    expectPrivate(await get(), 503);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("rejects a feature branch and a mismatched authenticated environment", async () => {
    useProductionEnvironment();
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "feature/other");
    expectPrivate(await get(), 403);
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    vi.mocked(requireAdmin).mockResolvedValue({ environment: "testing" } as Awaited<ReturnType<typeof requireAdmin>>);
    expectPrivate(await get(), 403);
    expect(getDatabase).not.toHaveBeenCalled();
  });
  it.each([
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
  ] as const)("requires admin before acquisition (%s)", async (status, code) => {
    vi.mocked(requireAdmin).mockRejectedValue(new HttpError(status, code, "Access denied."));
    const response = await get();
    expectPrivate(response, status);
    expect(await response.json()).toMatchObject({ error: { code } });
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it.each([
    ["NODE_ENV", "development"],
    ["APP_ENV", "production"],
    ["APP_ENV", undefined],
    ["VERCEL", undefined],
    ["VERCEL_ENV", undefined],
    ["VERCEL_ENV", "production"],
    ["VERCEL_TARGET_ENV", undefined],
    ["VERCEL_TARGET_ENV", "production"],
    ["VERCEL_GIT_COMMIT_REF", "feature/other"],
    ["VERCEL_GIT_COMMIT_REF", undefined],
  ])("fails closed with %s=%s", async (name, value) => {
    vi.stubEnv(name, value);
    const response = await get();
    expectPrivate(response, 403);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("rejects a session bound to a different environment", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({ environment: "development" } as Awaited<ReturnType<typeof requireAdmin>>);
    const response = await get();
    expectPrivate(response, 403);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it.each([
    undefined,
    databaseUrl.replace(/_testing$/u, "_production"),
    databaseUrl.replace(/_testing$/u, "_dev"),
  ])("rejects a missing or mismatched logical database", async (value) => {
    vi.stubEnv("DATABASE_URL", value);
    const response = await get();
    expectPrivate(response, 503);
    expect(await response.json()).toMatchObject({ error: { code: "SERVICE_UNAVAILABLE" } });
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("rejects unsupported query parameters without acquiring DB", async () => {
    const response = await get("?limit=50");
    expectPrivate(response, 400);
    expect(await response.json()).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("does not read storage when Next invokes GET for an implicit HEAD", async () => {
    const fetch = wireRows([columns.map(() => null)]);
    const response = await historyRoute.GET(new Request(url, { method: "HEAD" }));
    expectPrivate(response, 405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(getDatabase).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns a genuine empty list from the storage sentinel", async () => {
    const fetch = wireRows([columns.map(() => null)]);
    const response = await get();
    expectPrivate(response, 200);
    expect(await response.json()).toEqual({ data: [] });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("returns the latest 25 headers with a single SELECT and a bounded public projection", async () => {
    const rows = Array.from({ length: 25 }, (_, index) => batch(25 - index));
    rows[1][9] = "interrupted";
    rows[1][11] = "2026-11-29 07:25:12.310";
    rows[2][9] = "complete";
    rows[2][11] = "2026-11-29 07:25:12.310";
    rows[2][13] = JSON.stringify({ planned: 3, actual: 3, succeeded: 1, failed: 2, incomplete: 0 });
    const fetch = wireRows(rows);

    const response = await get();
    expectPrivate(response, 200);
    const body = await response.text();
    const { data } = JSON.parse(body);
    expect(data).toHaveLength(25);
    expect(data.map((row: { identity: { environmentRef: string } }) => row.identity.environmentRef))
      .toEqual(rows.map((row) => row[2]));
    expect(data[0]).toEqual({
      identity: { batchId: "shared-label", environmentRef: executionRef(25) },
      status: "partial", evidence: "preliminary", counts,
      startedAt: "2026-11-29T07:23:12.310Z", completedAt: null,
    });
    expect(data[1]).toMatchObject({ status: "interrupted", completedAt: "2026-11-29T07:25:12.310Z" });
    expect(data[2]).toMatchObject({ status: "complete", counts: { failed: 2 } });
    expect(Buffer.byteLength(body)).toBeLessThan(16 * 1024);
    expect(body).not.toMatch(/artifactSha256|rawBytes|rawJsonl|coordinates|route|machine|fixture_password/i);

    expect(getDatabase).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    const request = JSON.parse(fetch.mock.calls[0][1]!.body!);
    expect(request.query).toMatch(/^\s*SELECT[\s\S]*FROM formal_experiment_batches ORDER BY id DESC LIMIT 25[\s\S]*ORDER BY b\.id DESC/u);
    expect(request.query).not.toMatch(/artifact_chunks|batch_datasets|node_order|INSERT|COMMIT/i);
  });

  it.each([
    [],
    [batch(1), batch(2)],
    [batch(1).map((value, index) => index === 13 ? "bad-summary" : value)],
    Array.from({ length: 26 }, (_, index) => batch(26 - index)),
  ].map((rows) => ({ rows })))("fails closed on incomplete or corrupt stored headers", async ({ rows }) => {
    const fetch = wireRows(rows);
    const response = await get();
    expectPrivate(response, 503);
    expect(await response.json()).toEqual({
      error: { code: "UNAVAILABLE", message: "Formal history is unavailable." },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects a repeated execution identity even when physical row IDs differ", async () => {
    const first = batch(2);
    const second = batch(1);
    second[2] = first[2];
    const fetch = wireRows([first, second]);
    const response = await get();
    expectPrivate(response, 503);
    expect(await response.json()).toMatchObject({ error: { code: "SERVICE_UNAVAILABLE" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("sanitizes driver failures and exposes no mutation handler", async () => {
    const fetch = vi.fn<DatabaseFetch>(async () => { throw new Error("private transport details"); });
    vi.mocked(getDatabase).mockImplementation(() => createDatabase(databaseUrl, fetch));

    const response = await get();
    expectPrivate(response, 503);
    expect(await response.json()).toEqual({
      error: { code: "UNAVAILABLE", message: "Formal history is unavailable." },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    for (const name of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect(historyRoute).not.toHaveProperty(name);
    }
  });
});

describe("formal history detail API", () => {
  it("returns a private not-found response for a missing Production batch", async () => {
    useProductionEnvironment();
    const fetch = wireRows([columns.map(() => null)], productionDatabaseUrl);
    const response = await detailRoute.GET(new Request(
      "https://production.example.test/api/formal-experiments/detail" + detailQuery,
    ));
    expectPrivate(response, 404);
    expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([[401, "UNAUTHORIZED"], [403, "FORBIDDEN"]] as const)(
    "rejects unauthorized sessions before acquiring DB (%s)", async (status, code) => {
      vi.mocked(requireAdmin).mockRejectedValue(new HttpError(status, code, "Access denied."));
      const response = await getDetail();
      expectPrivate(response, status);
      expect(await response.json()).toMatchObject({ error: { code } });
      expect(getDatabase).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["VERCEL_GIT_COMMIT_REF", "feature/other"],
    ["VERCEL_TARGET_ENV", undefined],
    ["APP_ENV", "production"],
  ])("rejects unsupported %s before acquiring DB", async (name, value) => {
    vi.stubEnv(name, value);
    expectPrivate(await getDetail(), 403);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it.each(["HEAD", "POST", "PUT", "PATCH", "DELETE"])(
    "rejects %s before authentication or DB access", async (method) => {
      const response = await getDetail(detailQuery, method);
      expectPrivate(response, 405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(requireAdmin).not.toHaveBeenCalled();
      expect(getDatabase).not.toHaveBeenCalled();
      expect(detailRoute).not.toHaveProperty(method);
    },
  );

  it.each([
    "",
    "?batchId=shared-label",
    "?environmentRef=" + executionRef(1),
    detailQuery + "&batchId=other",
    detailQuery + "&x=1",
    "?batchId=shared-label&batchId=duplicate",
    "?batchId=bad%20label&environmentRef=" + executionRef(1),
    "?batchId=" + "a".repeat(65) + "&environmentRef=" + executionRef(1),
    "?batchId=shared-label&environmentRef=" + executionRef(1).toUpperCase(),
    "?batchId=shared-label&environmentRef=1",
    "?batchId=" + "%61".repeat(140) + "&environmentRef=" + executionRef(1),
  ])("rejects malformed or ambiguous identity before DB (%s)", async (query) => {
    const response = await getDetail(query);
    expectPrivate(response, 400);
    expect(await response.json()).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("rejects a different logical database before acquisition", async () => {
    vi.stubEnv("DATABASE_URL", databaseUrl.replace(/_testing$/u, "_dev"));
    expectPrivate(await getDetail(), 503);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("returns not found only for an explicit missing-execution sentinel", async () => {
    const fetch = wireRows([columns.map(() => null)]);
    const response = await getDetail();
    expectPrivate(response, 404);
    expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][1]?.body).toContain("b.batch_id = 'shared-label' AND b.environment_ref = '" + executionRef(1) + "'");
  });

  it("refuses a valid oversized header without reading references or chunks", async () => {
    const oversized = batch(1);
    oversized[5] = "5242881";
    oversized[6] = "41";
    const fetch = wireRows([oversized]);
    const response = await getDetail();
    expectPrivate(response, 422);
    expect(await response.json()).toMatchObject({ error: { code: "HISTORY_DETAIL_LIMIT" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { rows: [], code: "UNAVAILABLE" },
    { rows: [batch(2)], code: "CORRUPT_HISTORY" },
    { rows: [batch(1).map((value, index) => index === 13 ? "private broken summary" : value)], code: "CORRUPT_HISTORY" },
  ])("distinguishes an unavailable result from known corrupt header data", async ({ rows, code }) => {
    const fetch = wireRows(rows);
    const response = await getDetail();
    expectPrivate(response, 503);
    const body = await response.text();
    expect(JSON.parse(body)).toMatchObject({ error: { code } });
    expect(body).not.toContain("private broken summary");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([5_000, 20_000])("aborts the in-flight transport at the selected %i ms timeout without retry", async (selected) => {
    const timeout = new AbortController();
    const started = Promise.withResolvers<AbortSignal>();
    const original = AbortSignal.timeout.bind(AbortSignal);
    const clock = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) =>
      ms === selected ? timeout.signal : original(ms),
    );
    const fetch = vi.fn<DatabaseFetch>((_input, init) => new Promise((_resolve, reject) => {
      const signal = (init as RequestInit).signal!;
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      started.resolve(signal);
    }));
    vi.mocked(getDatabase).mockImplementation((signal) => createDatabase(databaseUrl, fetch, signal));
    try {
      const read = getDetail();
      const signal = await started.promise;
      expect(clock.mock.calls.map(([ms]) => ms)).toEqual([20_000, 5_000]);
      expect(signal.aborted).toBe(false);
      timeout.abort();
      expect(signal.aborted).toBe(true);
      const response = await read;
      expectPrivate(response, 503);
      expect(await response.json()).toMatchObject({ error: { code: "UNAVAILABLE" } });
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      clock.mockRestore();
    }
  });

  it("treats missing SQL response metadata as unavailable rather than corrupt stored data", async () => {
    const fetch = vi.fn<DatabaseFetch>(async () => Response.json({
      types: [{ name: "id", type: "VARCHAR" }],
      rows: [[batch(1)[0]]],
    }, { headers: { "TiDB-Session": "fixture-session" } }));
    vi.mocked(getDatabase).mockImplementation((signal) => createDatabase(databaseUrl, fetch, signal));
    const response = await getDetail();
    expectPrivate(response, 503);
    expect(await response.json()).toMatchObject({ error: { code: "UNAVAILABLE" } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("propagates request cancellation while the SDK reads the response body", async () => {
    const abort = new AbortController();
    const reading = Promise.withResolvers<AbortSignal>();
    const fetch = vi.fn<DatabaseFetch>(async (_input, init) => {
      const signal = (init as RequestInit).signal!;
      const body = new ReadableStream({
        pull(controller) {
          signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
          reading.resolve(signal);
          return new Promise<void>(() => {});
        },
      });
      return new Response(body, { headers: { "TiDB-Session": "fixture-session" } });
    });
    vi.mocked(getDatabase).mockImplementation((signal) => createDatabase(databaseUrl, fetch, signal));
    const read = detailRoute.GET(new Request(url + "/detail" + detailQuery, { signal: abort.signal }));
    const transportSignal = await reading.promise;
    abort.abort();
    expect(transportSignal.aborted).toBe(true);
    expectPrivate(await read, 503);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
