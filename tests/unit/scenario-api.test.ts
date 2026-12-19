// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDatabase, getDatabase } from "@/db/client";
import { HttpError } from "@/lib/http/request-security";
import { GET, POST } from "@/app/api/scenarios/route";
import { GET as detail, PUT, DELETE } from "@/app/api/scenarios/[id]/route";
import {
  fakeDatabaseUrl,
  recordExistsReply,
  type DatabaseFetch,
} from "../fixtures/tidb-http";
import { flag } from "../fixtures/order";
import {
  scenarioInput as input,
  scenarioWire,
  scenarioDtoFixture,
} from "../fixtures/scenario";
const boundary = vi.hoisted(() => ({ status: 0 }));
vi.mock("@/lib/security/admin", () => ({
  requireAdmin: async () => {
    if (boundary.status)
      throw new HttpError(boundary.status, "UNAUTHORIZED", "Access denied.");
    return { origin: "http://localhost:3000" };
  },
}));
vi.mock("@/db/client", async (original) => ({
  ...(await original<typeof import("@/db/client")>()),
  getDatabase: vi.fn(),
}));
let replies: unknown[], queries: string[];
const id = "9007199254740995",
  context = () => ({ params: Promise.resolve({ id }) });
function request(
  method = "GET",
  body?: unknown,
  url = "http://localhost:3000/api/scenarios",
  origin = "http://localhost:3000",
) {
  return new Request(url, {
    method,
    headers: { origin, "content-type": "application/json" },
    ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }),
  });
}
beforeEach(() => {
  boundary.status = 0;
  replies = [];
  queries = [];
  vi.stubEnv("APP_ENV", "development");
  vi.stubEnv("DATABASE_URL", fakeDatabaseUrl);
  const transport: DatabaseFetch = async (_url, init) => {
    const { query } = JSON.parse(init!.body);
    queries.push(query);
    if (!replies.length) throw new Error("Unexpected fixture SQL");
    const reply = replies.shift();
    const value = typeof reply === "function" ? reply(query) : reply;
    if (value instanceof Error) throw value;
    return value instanceof Response
      ? value
      : Response.json(value, {
          headers: { "TiDB-Session": "synthetic-session" },
        });
  };
  vi.mocked(getDatabase).mockImplementation(() =>
    createDatabase(fakeDatabaseUrl, transport),
  );
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());
describe("Scenario protected HTTP contracts", () => {
  it.each([401, 403, 503])(
    "denies both list views and all mutation/detail handlers on auth %i before DB acquisition",
    async (status) => {
      boundary.status = status;
      const result = await Promise.all([
        GET(request()),
        GET(
          request(
            "GET",
            undefined,
            "http://localhost:3000/api/scenarios?view=summary",
          ),
        ),
        POST(request("POST", input)),
        detail(request(), context()),
        PUT(request("PUT", input), context()),
        DELETE(request("DELETE"), context()),
      ]);
      expect(result.map((r) => r.status)).toEqual([
        status,
        status,
        status,
        status,
        status,
        status,
      ]);
      expect(getDatabase).not.toHaveBeenCalled();
      expect(queries).toEqual([]);
    },
  );
  it.each([
    "view=",
    "view=Summary",
    "view=summary&view=summary",
    "view=summary&limit=0",
    "view=summary&x=1",
  ])("rejects invalid summary query %s before SQL", async (query) => {
    expect(
      (
        await GET(
          request(
            "GET",
            undefined,
            "http://localhost:3000/api/scenarios?" + query,
          ),
        )
      ).status,
    ).toBe(400);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("limits ids before counting only persisted headers and returns a private lossless summary", async () => {
    const wire = scenarioWire();
    const extra = [
      "depot_name",
      "depot_active",
      "copy_count",
      "last_frozen_at",
    ];
    const [first] = wire.rows;
    replies = [
      {
        types: [
          ...wire.types,
          ...extra.map((name) => ({ name, type: "VARCHAR" })),
        ],
        rows: [
          [...first, "Barat", "0", "3", "2026-12-17 19:20:01.056"],
          ["9007199254740996", ...first.slice(1), "Utara", "1", "0", null],
          [
            "9007199254740997",
            ...first.slice(1),
            "Utara",
            "1",
            "1",
            "2026-12-17 19:20:01",
          ],
        ],
      },
    ];
    const res = await GET(
      request(
        "GET",
        undefined,
        "http://localhost:3000/api/scenarios?view=summary&after=9007199254740994&limit=2",
      ),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({
      data: [
        {
          ...scenarioDtoFixture,
          depotName: "Barat",
          depotIsActive: false,
          savedCopyCount: "3",
          lastFrozenAt: "2026-12-17T19:20:01.056Z",
        },
        {
          ...scenarioDtoFixture,
          id: "9007199254740996",
          depotName: "Utara",
          depotIsActive: true,
          savedCopyCount: "0",
          lastFrozenAt: null,
        },
      ],
      nextCursor: "9007199254740996",
    });
    expect(queries).toHaveLength(1);
    const sql = queries[0]
      .replaceAll("`", "")
      .replace(/\s+/g, " ")
      .toLowerCase();
    expect(sql).toMatch(
      /from \(select .*from scenarios where .*id > .*9007199254740994.*order by .*id asc limit 3\).*left join benchmark_cases on .*scenario_id.*group by/,
    );
    expect(sql).toContain("count(benchmark_cases.id)");
    expect(sql).toContain("max(benchmark_cases.frozen_at)");
    expect(sql).toMatch(/left join depots on depots.id = scenarios.depot_id/);
    expect(sql).toContain("left join scenarios on scenarios.id = copies.id");
    expect(sql).toContain(
      "left join benchmark_cases on benchmark_cases.scenario_id = page.id",
    );
    expect(sql).toMatch(/order by scenarios.id asc$/);
    expect(sql).toContain("depots.name as depot_name");
    expect(sql).not.toMatch(
      /benchmark_case_points|join orders|where .*is_active/,
    );
  });

  it("produces an explicit empty page even when TiDB would omit rows for an empty SELECT", async () => {
    const wire = scenarioWire();
    const types = [
      ...wire.types,
      ...["depot_name", "depot_active", "copy_count", "last_frozen_at"].map(
        (name) => ({ name, type: "VARCHAR" }),
      ),
    ];
    replies = [
      (sql: string) =>
        /select 1 as anchor\) as guaranteed left join/i.test(sql)
          ? { types, rows: [types.map(() => null)] }
          : { types },
    ];
    const res = await GET(
      request(
        "GET",
        undefined,
        "http://localhost:3000/api/scenarios?view=summary",
      ),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: [], nextCursor: null });
    expect(queries).toHaveLength(1);
  });

  it("rejects contradictory copy metadata instead of presenting an empty history", async () => {
    const wire = scenarioWire();
    replies = [
      {
        types: [
          ...wire.types,
          ...["depot_name", "depot_active", "copy_count", "last_frozen_at"].map(
            (name) => ({ name, type: "VARCHAR" }),
          ),
        ],
        rows: [[...wire.rows[0], "Barat", "1", "1", null]],
      },
    ];
    const res = await GET(
      request(
        "GET",
        undefined,
        "http://localhost:3000/api/scenarios?view=summary",
      ),
    );
    expect(res.status).toBe(503);
  });

  it("lists and reads protected no-store JSON with lossless ids and seeds", async () => {
    replies = [scenarioWire(), recordExistsReply("1"), scenarioWire()];
    const list = await GET(request());
    expect(list.status).toBe(200);
    expect(list.headers.get("cache-control")).toBe("private, no-store");
    expect(await list.json()).toEqual({
      data: [scenarioDtoFixture],
      nextCursor: null,
    });
    const response = await detail(request(), context());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: scenarioDtoFixture });
    expect(queries).toHaveLength(3);
    for (const sql of queries.slice(1)) {
      expect(sql).toMatch(/^select\b/i);
      expect(sql).toContain(id);
    }
  });
  it("creates/updates/deletes only its selected Scenario and returns expected envelopes", async () => {
    replies = [
      { rowsAffected: 1, sLastInsertID: id },
      scenarioWire(),
      { rowsAffected: 0 },
      scenarioWire(),
      flag("0"),
      { rowsAffected: 1 },
    ];
    const create = await POST(request("POST", input));
    expect(create.status).toBe(201);
    expect(await create.json()).toEqual({ data: scenarioDtoFixture });
    expect((await PUT(request("PUT", input), context())).status).toBe(200);
    const remove = await DELETE(request("DELETE"), context());
    expect(remove.status).toBe(204);
    expect(await remove.text()).toBe("");
    expect(remove.headers.get("cache-control")).toBe("private, no-store");
    expect(queries).toHaveLength(6);
    expect(queries[5]).toContain(id);
  });
  it("rejects Origin violations, invalid lifecycle/config and malformed query before DB", async () => {
    expect(
      (
        await POST(
          request("POST", input, undefined, "https://attacker.invalid"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await PUT(
          request("PUT", input, undefined, "https://attacker.invalid"),
          context(),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await DELETE(
          request("DELETE", {}, undefined, "https://attacker.invalid"),
          context(),
        )
      ).status,
    ).toBe(403);
    expect(
      (await POST(request("POST", { ...input, status: "draft" }))).status,
    ).toBe(400);
    expect(
      (await POST(request("POST", { ...input, radiusMaxM: -1 }))).status,
    ).toBe(400);
    expect(
      (
        await GET(
          request(
            "GET",
            undefined,
            "http://localhost:3000/api/scenarios?limit=101",
          ),
        )
      ).status,
    ).toBe(400);
    expect(
      (await detail(request(), { params: Promise.resolve({ id: "01" }) }))
        .status,
    ).toBe(400);
    expect(getDatabase).not.toHaveBeenCalled();
  });
  it.each([
    ["text/plain", "{}", 415],
    ["application/json", "{", 400],
    ["application/json", "x".repeat(17000), 413],
  ] as const)(
    "rejects invalid body/media %s before DB",
    async (media, body, status) => {
      const response = await DELETE(
        new Request("http://localhost:3000/api/scenarios/" + id, {
          method: "DELETE",
          body,
          headers: { origin: "http://localhost:3000", "content-type": media },
        }),
        context(),
      );
      expect(response.status).toBe(status);
      expect(getDatabase).not.toHaveBeenCalled();
    },
  );
  it("rejects cross-environment configuration without acquiring the DB", async () => {
    vi.stubEnv("APP_ENV", "production");
    expect((await GET(request())).status).toBe(503);
    expect(getDatabase).not.toHaveBeenCalled();
  });
  it("returns 409 for definitive Depot/child conflicts and never leaks SQL details", async () => {
    replies = [
      { rowsAffected: 0, sLastInsertID: null },
      flag("0"),
      Response.json(
        { code: 1451, message: "synthetic private SQL" },
        { status: 409 },
      ),
    ];
    const create = await POST(request("POST", input));
    expect(create.status).toBe(409);
    expect(await create.json()).toMatchObject({
      error: { code: "INVALID_DEPOT" },
    });
    const remove = await DELETE(request("DELETE"), context());
    expect(remove.status).toBe(409);
    const body = await remove.text();
    expect(body).toContain("SCENARIO_IN_USE");
    expect(body).not.toContain("synthetic private SQL");
  });
  it("returns 404 for a deleted Scenario when a direct SELECT would omit rows", async () => {
    replies = [
      (query: string) =>
        /^select cast\(exists\(/i.test(query)
          ? recordExistsReply("0")
          : { types: scenarioWire().types },
    ];
    const response = await detail(request(), context());
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(queries).toHaveLength(1);
    expect(queries[0]).toMatch(
      /^select cast\(exists\(select 1 from `scenarios` where /i,
    );
    expect(queries[0]).toContain(id);
  });
  it.each([
    ["invalid flag", { ...recordExistsReply("0"), rows: [["2"]] }],
    [
      "unexpected flag column",
      { types: [{ name: "other", type: "VARCHAR" }], rows: [["0"]] },
    ],
    ["missing flag metadata", { rows: [["0"]] }],
    ["transport failure", new Error("synthetic private URL")],
  ])(
    "returns unavailable for a Scenario existence check with %s",
    async (_label, reply) => {
      replies = [reply];
      const response = await detail(request(), context());
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        error: { code: "UNAVAILABLE", message: "Scenario unavailable." },
      });
      expect(queries).toHaveLength(1);
      expect(queries[0]).toMatch(/^select\b/i);
    },
  );
  it.each([
    ["an empty row array", { ...scenarioWire(), rows: [] }],
    ["omitted rows", { types: scenarioWire().types }],
    ["omitted column metadata", { rows: scenarioWire().rows }],
  ])(
    "fails closed when a positive Scenario flag is followed by %s",
    async (_label, reply) => {
      replies = [recordExistsReply("1"), reply];
      const response = await detail(request(), context());
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({
        error: { code: "UNAVAILABLE" },
      });
      expect(queries).toHaveLength(2);
      expect(queries.every((query) => /^select\b/i.test(query))).toBe(true);
    },
  );
  it("preserves missing-id responses and unknown mutation outcomes without automatic retry", async () => {
    replies = [flag("0"), { rowsAffected: 0 }];
    expect((await DELETE(request("DELETE"), context())).status).toBe(404);
    replies = [
      { rowsAffected: 1, sLastInsertID: id },
      Response.json({ message: "synthetic secret" }, { status: 500 }),
    ];
    const response = await POST(request("POST", input));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: { code: "MUTATION_OUTCOME_UNKNOWN" },
    });
    expect(queries).toHaveLength(4);
  });
});
