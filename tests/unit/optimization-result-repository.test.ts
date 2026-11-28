import { describe, expect, it, vi } from "vitest";
import { createDatabase } from "@/db/client";
import { createOptimizationResultRepository } from "@/db/repositories/optimization-result-repository";
import type {
  NewExperimentAttempt,
  StoredExperiment,
} from "@/lib/validation/optimization-result";

type Fetch = NonNullable<Parameters<typeof createDatabase>[1]>;
type Reply = Record<string, unknown> | Response | Error;

const experiment: StoredExperiment = {
  id: "9007199254740993",
  requestId: "ce37c641-d21f-4d8b-9158-69306f76c89a",
  benchmarkCaseId: "9007199254740995",
  distanceMatrixId: "9007199254740997",
  inputHash: "a".repeat(64),
  matrixHash: "b".repeat(64),
  algorithm: "NN_2OPT",
  algorithmVersion: "nn-two-opt/v1",
  createdAt: "2026-11-29T01:01:01.000Z",
};
const attemptId = "9007199254740999";
const success: Extract<NewExperimentAttempt, { status: "succeeded" }> = {
  experimentId: experiment.id,
  benchmarkCaseId: experiment.benchmarkCaseId,
  requestId: "87692583-f1b0-4e98-a0d1-5943d9d6502d",
  timingKind: "operational-demo",
  runNumber: 1,
  attemptNumber: 1,
  startedAt: "2026-11-29T01:01:02.123Z",
  completedAt: "2026-11-29T01:01:02.456Z",
  status: "succeeded",
  failureCode: null,
  metrics: {
    baselineDistanceM: 16,
    hybridDistanceM: 12,
    distanceSavedM: 4,
    improvementPercentage: 25,
    executionTimeMs: 0.125,
    customerCount: 2,
    visitedCustomerCount: 2,
    routeValid: true,
    twoOptPasses: 2,
    acceptedImprovements: 1,
  },
  routePoints: [
    ...[0, 1, 2, 0].map((nodeIndex, sequenceNumber) => ({
      routeKind: "baseline" as const,
      sequenceNumber,
      nodeIndex,
      distanceFromPreviousM: [null, 3, 6, 7][sequenceNumber],
    })),
    ...[0, 2, 1, 0].map((nodeIndex, sequenceNumber) => ({
      routeKind: "hybrid" as const,
      sequenceNumber,
      nodeIndex,
      distanceFromPreviousM: [null, 4, 6, 2][sequenceNumber],
    })),
  ],
};
const failure: NewExperimentAttempt = {
  ...success,
  status: "failed",
  metrics: null,
  failureCode: "ALGORITHM_INVALID_ROUTE",
  routePoints: [],
};

function wire(columns: string[], rows: (string | null)[][]): Reply {
  return { types: columns.map((name) => ({ name, type: "CHAR" })), rows };
}

function sqlUtc(timestamp: string) {
  return timestamp.replace("T", " ").slice(0, -1);
}

function experimentReply(record: StoredExperiment | null = experiment) {
  return wire(
    ["experiment"],
    [
      [
        record &&
          JSON.stringify({
            ...record,
            createdAt: sqlUtc(record.createdAt),
          }),
      ],
    ],
  );
}

function sourceReply(overrides: Record<string, unknown> = {}) {
  return wire(
    ["sources"],
    [
      [
        JSON.stringify({
          benchmarkCaseId: experiment.benchmarkCaseId,
          distanceMatrixId: experiment.distanceMatrixId,
          matrixCaseId: experiment.benchmarkCaseId,
          inputHash: experiment.inputHash,
          matrixInputHash: experiment.inputHash,
          matrixHash: experiment.matrixHash,
          casePointCount: 3,
          matrixPointCount: 3,
          ...overrides,
        }),
      ],
    ],
  );
}

function attemptReply(
  attempt: NewExperimentAttempt | null = success,
  pointOverrides: Record<string, unknown> = {},
  metricOverrides: Record<string, unknown> = {},
) {
  const columns = ["attempt", "route_point"];
  if (!attempt) return wire(columns, [[null, null]]);
  const { routePoints, ...rest } = attempt;
  const metrics =
    rest.metrics === null
      ? Object.fromEntries(
          Object.keys(success.metrics).map((key) => [key, null]),
        )
      : { ...rest.metrics, routeValid: 1 };
  const encoded = JSON.stringify({
    ...rest,
    id: attemptId,
    startedAt: sqlUtc(rest.startedAt),
    completedAt: sqlUtc(rest.completedAt),
    metrics: { ...metrics, ...metricOverrides },
  });
  if (routePoints.length === 0) return wire(columns, [[encoded, null]]);
  return wire(
    columns,
    routePoints.map((point, index) => [
      encoded,
      JSON.stringify({
        ...point,
        benchmarkCaseId: attempt.benchmarkCaseId,
        experimentRunId: attemptId,
        frozenKind: point.nodeIndex === 0 ? "depot" : "order",
        ...(index === 1 ? pointOverrides : {}),
      }),
    ]),
  );
}

function ack(id: string) {
  return { rowsAffected: 1, sLastInsertID: id };
}

function connect(replies: Reply[]) {
  const calls: { query: string; session: string | null }[] = [];
  const transport = vi.fn<Fetch>(async (_url, init) => {
    const { query } = JSON.parse(init!.body);
    const session = new Headers(init!.headers).get("TiDB-Session");
    calls.push({ query, session });
    const reply = replies.shift();
    if (!reply) throw new Error("Unexpected SQL in offline fixture");
    if (reply instanceof Response) return reply;
    if (reply instanceof Error) throw reply;
    return Response.json(reply, {
      headers: {
        "TiDB-Session": query === "BEGIN" || session === "tx" ? "tx" : "read",
      },
    });
  });
  const repository = createOptimizationResultRepository(() =>
    createDatabase(
      "mysql://synthetic:fixture@gateway.example.test:4000/test",
      transport,
    ),
  );
  return { calls, repository, pending: replies };
}

function attemptPrefix() {
  return [
    {},
    experimentReply(),
    sourceReply(),
    attemptReply(null),
    attemptReply(null),
  ];
}

describe("Optimization result persistence over mocked TiDB HTTP", () => {
  it("inserts an experiment bound to the frozen source and reads it back before COMMIT", async () => {
    const { id, ...definition } = experiment;
    const fixture = connect([
      {},
      experimentReply(null),
      sourceReply(),
      ack(id),
      experimentReply(),
      {},
    ]);

    await expect(
      fixture.repository.appendExperiment(definition),
    ).resolves.toEqual(experiment);
    expect(fixture.calls.map(({ query }) => query)).toEqual([
      "BEGIN",
      expect.stringMatching(/^\s*select\b/iu),
      expect.stringContaining("distance_matrices"),
      expect.stringMatching(/^insert into `experiments`/iu),
      expect.stringContaining(experiment.requestId),
      "COMMIT",
    ]);
    expect(fixture.calls[3].query).toContain(experiment.distanceMatrixId);
    expect(
      fixture.calls.slice(1).every(({ session }) => session === "tx"),
    ).toBe(true);
    expect(fixture.pending).toEqual([]);
  });

  it("commits a run and both exact directed route sequences on the same session", async () => {
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      { rowsAffected: 8 },
      attemptReply(),
      {},
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).resolves.toEqual({
      id: attemptId,
      ...success,
    });
    const statements = fixture.calls.map(({ query }) => query);
    expect(statements.filter((query) => /^insert into/iu.test(query))).toEqual([
      expect.stringContaining("`experiment_runs`"),
      expect.stringContaining("`experiment_route_points`"),
    ]);
    expect(statements[6]).toContain("'baseline', 3, 0, 7");
    expect(statements[6]).toContain("'hybrid', 3, 0, 2");
    expect(statements.at(-1)).toBe("COMMIT");
    expect(fixture.calls.slice(1).map(({ session }) => session)).toEqual(
      Array(8).fill("tx"),
    );
    expect(fixture.pending).toEqual([]);
  });

  it("persists the failed attempt without metrics or route writes", async () => {
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      attemptReply(failure),
      {},
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, failure),
    ).resolves.toEqual({
      id: attemptId,
      ...failure,
    });
    expect(
      fixture.calls.filter(({ query }) => /^insert into/iu.test(query)),
    ).toEqual([
      expect.objectContaining({
        query: expect.stringContaining("'ALGORITHM_INVALID_ROUTE'"),
      }),
    ]);
    expect(fixture.pending).toEqual([]);
  });

  it.each([
    { matrixCaseId: "123" },
    { inputHash: "c".repeat(64) },
    { matrixInputHash: "c".repeat(64) },
    { matrixHash: "c".repeat(64) },
    { casePointCount: 4, matrixPointCount: 4 },
  ])(
    "rejects a frozen source mismatch before an attempt insert",
    async (overrides) => {
      const fixture = connect([
        {},
        experimentReply(),
        sourceReply(overrides),
        {},
      ]);
      await expect(
        fixture.repository.appendAttempt(experiment, success),
      ).rejects.toMatchObject({
        code: "BENCHMARK_INPUT_MISMATCH",
      });
      expect(fixture.calls.at(-1)?.query).toBe("ROLLBACK");
      expect(fixture.calls.some(({ query }) => /^insert/iu.test(query))).toBe(
        false,
      );
      expect(fixture.pending).toEqual([]);
    },
  );

  it("rejects malformed and cross-case persisted route rows before COMMIT", async () => {
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      { rowsAffected: 8 },
      attemptReply(success, { benchmarkCaseId: "123", frozenKind: null }),
      {},
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).rejects.toMatchObject({
      code: "CORRUPT_RESULT",
    });
    expect(fixture.calls.at(-1)?.query).toBe("ROLLBACK");
    expect(fixture.pending).toEqual([]);
  });

  it("rolls back a partial point insert acknowledgement", async () => {
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      { rowsAffected: 7 },
      {},
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).rejects.toMatchObject({
      code: "CORRUPT_RESULT",
    });
    expect(fixture.calls.at(-1)).toEqual({ query: "ROLLBACK", session: "tx" });
    expect(fixture.pending).toEqual([]);
  });

  it("reports a lost COMMIT acknowledgement and recovers through a scoped read", async () => {
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      { rowsAffected: 8 },
      attemptReply(),
      new Error("Connection dropped"),
      attemptReply(),
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).rejects.toMatchObject({
      code: "COMMIT_UNKNOWN",
      requestId: success.requestId,
    });
    expect(fixture.calls.at(-1)?.query).toBe("COMMIT");
    await expect(
      fixture.repository.findAttemptByRequestId(
        experiment.id,
        success.requestId,
      ),
    ).resolves.toEqual({
      id: attemptId,
      ...success,
    });
    expect(fixture.calls.at(-1)?.session).not.toBe("tx");
    expect(fixture.calls.at(-1)?.query).toContain(experiment.id);
    expect(fixture.calls.at(-1)?.query).toContain(success.requestId);
    expect(fixture.pending).toEqual([]);
  });

  it("reports session loss without a sessionless ROLLBACK or new write", async () => {
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      Response.json({ rowsAffected: 8 }),
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).rejects.toMatchObject({
      code: "ROLLBACK_UNKNOWN",
      requestId: success.requestId,
    });
    expect(fixture.calls.at(-1)?.query).toMatch(
      /^insert into `experiment_route_points`/iu,
    );
    expect(fixture.pending).toEqual([]);
  });

  it("returns only anchored absence and rejects an empty response", async () => {
    const fixture = connect([
      attemptReply(null),
      wire(["attempt", "route_point"], []),
    ]);
    await expect(
      fixture.repository.findAttemptBySlot(experiment.id, 1, 1),
    ).resolves.toBeNull();
    await expect(
      fixture.repository.findAttemptBySlot(experiment.id, 1, 1),
    ).rejects.toMatchObject({
      code: "CORRUPT_RESULT",
    });
    expect(fixture.calls[0].query).toMatch(/LEFT JOIN/iu);
  });

  it.each([0, 16])(
    "persists the unchanged route when its baseline is %s m",
    async (distance) => {
      const unchanged: NewExperimentAttempt = {
        ...success,
        metrics: {
          ...success.metrics,
          baselineDistanceM: distance,
          hybridDistanceM: distance,
          distanceSavedM: 0,
          improvementPercentage: distance === 0 ? null : 0,
          twoOptPasses: 1,
          acceptedImprovements: 0,
        },
        routePoints: ["baseline", "hybrid"].flatMap((kind) =>
          success.routePoints.slice(0, 4).map((point) => ({
            ...point,
            routeKind: kind as "baseline" | "hybrid",
            distanceFromPreviousM:
              point.sequenceNumber === 0
                ? null
                : distance === 0
                  ? 0
                  : point.distanceFromPreviousM,
          })),
        ),
      };
      const fixture = connect([
        ...attemptPrefix(),
        ack(attemptId),
        { rowsAffected: 8 },
        attemptReply(unchanged),
        {},
      ]);
      await expect(
        fixture.repository.appendAttempt(experiment, unchanged),
      ).resolves.toEqual({ id: attemptId, ...unchanged });
      expect(fixture.pending).toEqual([]);
    },
  );

  it("rejects unverified attempt data before opening a transaction", async () => {
    const fixture = connect([]);
    const malformed = {
      ...success,
      metrics: {
        ...success.metrics,
        executionTimeMs: Number.POSITIVE_INFINITY,
      },
    };
    const inconsistent = {
      ...success,
      metrics: { ...success.metrics, distanceSavedM: 5 },
    };
    for (const attempt of [malformed, inconsistent]) {
      await expect(
        fixture.repository.appendAttempt(experiment, attempt),
      ).rejects.toMatchObject({ code: "RESULT_INVALID" });
    }
    expect(fixture.calls).toEqual([]);
  });

  it("rejects a persisted failed run with a fabricated metric", async () => {
    const fixture = connect([
      attemptReply(failure, {}, { executionTimeMs: 0 }),
    ]);
    await expect(
      fixture.repository.findAttemptByRequestId(
        experiment.id,
        failure.requestId,
      ),
    ).rejects.toMatchObject({
      code: "CORRUPT_RESULT",
    });
    expect(fixture.pending).toEqual([]);
  });

  it("replays the original result for the same request and slot without another insert", async () => {
    const fixture = connect([
      {},
      experimentReply(),
      sourceReply(),
      attemptReply(),
      {},
    ]);
    const replay = {
      ...success,
      metrics: { ...success.metrics, executionTimeMs: 7 },
    };
    await expect(
      fixture.repository.appendAttempt(experiment, replay),
    ).resolves.toEqual({ ...success, id: attemptId });
    expect(fixture.calls.some(({ query }) => /^insert/iu.test(query))).toBe(
      false,
    );
    expect(fixture.pending).toEqual([]);
  });

  it("reconciles a concurrent request winner after the insert transaction rolls back", async () => {
    const duplicate = Response.json(
      { code: 1062, message: "Duplicate entry" },
      { status: 400 },
    );
    const fixture = connect([
      ...attemptPrefix(),
      duplicate,
      {},
      attemptReply(),
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).resolves.toEqual({ ...success, id: attemptId });
    expect(fixture.calls.at(-2)).toEqual({ query: "ROLLBACK", session: "tx" });
    expect(fixture.calls.at(-1)?.query).toContain(success.requestId);
    expect(fixture.calls.at(-1)?.session).not.toBe("tx");
    expect(fixture.calls.filter(({ query }) => query === "BEGIN")).toHaveLength(
      1,
    );
    expect(fixture.pending).toEqual([]);
  });

  it("rejects a concurrently claimed slot when another request owns it", async () => {
    const duplicate = Response.json(
      { code: 1062, message: "Duplicate entry" },
      { status: 400 },
    );
    const winner = {
      ...success,
      requestId: "80304cfc-ec8b-4e4d-9301-7c7113b26178",
    };
    const fixture = connect([
      ...attemptPrefix(),
      duplicate,
      {},
      attemptReply(null),
      attemptReply(winner),
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).rejects.toMatchObject({
      code: "ATTEMPT_CONFLICT",
      requestId: success.requestId,
    });
    expect(fixture.calls.at(-3)?.query).toBe("ROLLBACK");
    expect(fixture.pending).toEqual([]);
  });

  it("reconciles a matching request that becomes visible between recovery reads", async () => {
    const duplicate = Response.json(
      { code: 1062, message: "Duplicate entry" },
      { status: 400 },
    );
    const fixture = connect([
      ...attemptPrefix(),
      duplicate,
      {},
      attemptReply(null),
      attemptReply(),
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).resolves.toEqual({ ...success, id: attemptId });
    expect(fixture.calls.at(-3)?.query).toBe("ROLLBACK");
    expect(fixture.calls.at(-2)?.query).toContain(success.requestId);
    expect(fixture.calls.at(-1)?.query).toContain("`attempt_number` = 1");
    expect(fixture.pending).toEqual([]);
  });

  it("appends the first attempt of a distinct run without a predecessor check", async () => {
    const distinct = {
      ...success,
      requestId: "55384896-e846-4c08-b8d4-ae45c28d0540",
      runNumber: 2,
    };
    const fixture = connect([
      ...attemptPrefix(),
      ack(attemptId),
      { rowsAffected: 8 },
      attemptReply(distinct),
      {},
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, distinct),
    ).resolves.toEqual({ ...distinct, id: attemptId });
    expect(fixture.calls[4].query).toContain("`run_number` = 2");
    expect(fixture.calls[5].query).toMatch(/^insert into `experiment_runs`/iu);
    expect(fixture.pending).toEqual([]);
  });

  it("appends an attempt after a failure and keeps the preceding attempt intact", async () => {
    const retry = {
      ...success,
      requestId: "55384896-e846-4c08-b8d4-ae45c28d0540",
      attemptNumber: 2,
    };
    const fixture = connect([
      ...attemptPrefix(),
      attemptReply(failure),
      ack(attemptId),
      { rowsAffected: 8 },
      attemptReply(retry),
      {},
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, retry),
    ).resolves.toEqual({ ...retry, id: attemptId });
    expect(fixture.calls[5].query).toContain("`attempt_number` = 1");
    expect(
      fixture.calls.filter(({ query }) =>
        /^insert into `experiment_runs`/iu.test(query),
      ),
    ).toHaveLength(1);
    expect(
      fixture.calls.every(
        ({ query }) => !/^\s*(update|delete)\b/iu.test(query),
      ),
    ).toBe(true);
    expect(fixture.pending).toEqual([]);
  });

  it.each([null, success])(
    "rejects an explicit retry without an eligible predecessor",
    async (previous) => {
      const retry = {
        ...success,
        requestId: "55384896-e846-4c08-b8d4-ae45c28d0540",
        attemptNumber: 2,
      };
      const fixture = connect([...attemptPrefix(), attemptReply(previous), {}]);
      await expect(
        fixture.repository.appendAttempt(experiment, retry),
      ).rejects.toMatchObject({ code: "ATTEMPT_CONFLICT" });
      expect(fixture.calls.at(-1)?.query).toBe("ROLLBACK");
      expect(fixture.calls.some(({ query }) => /^insert/iu.test(query))).toBe(
        false,
      );
      expect(fixture.pending).toEqual([]);
    },
  );

  it("does not reconcile a failed header insert without a verified rollback", async () => {
    const duplicate = Response.json(
      { code: 1062, message: "Duplicate entry" },
      { status: 400 },
    );
    const fixture = connect([
      ...attemptPrefix(),
      duplicate,
      new Error("Connection dropped"),
    ]);
    await expect(
      fixture.repository.appendAttempt(experiment, success),
    ).rejects.toMatchObject({
      code: "ROLLBACK_UNKNOWN",
      requestId: success.requestId,
    });
    expect(fixture.calls.at(-1)).toEqual({ query: "ROLLBACK", session: "tx" });
    expect(fixture.pending).toEqual([]);
  });
});
