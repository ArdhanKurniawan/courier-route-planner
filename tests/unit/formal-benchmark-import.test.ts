// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createFormalExperimentService, FormalExperimentError, type FormalExperimentEntry } from "@/application/optimization/formal-experiment-service";
import { FormalArtifactError, parseFormalBenchmarkArtifact, formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";
import * as solver from "@/domain/nn-two-opt";
import { frozenOptimizationFixture } from "../fixtures/frozen-optimization";
import { artifact } from "../fixtures/formal-benchmark-artifact";

const encoder = new TextEncoder();
const jsonl = (records: unknown[]) => encoder.encode(records.map((record) => JSON.stringify(record)).join("\n") + "\n");
const fixture = frozenOptimizationFixture();


function repository() {
  const rows = new Map<string, FormalExperimentEntry>();
  const id = ({ batchId, environmentRef }: { batchId: string; environmentRef: string }) => `${batchId}:${environmentRef}`;
  return {
    rows,
    findByExecution: vi.fn(async (key) => rows.get(id(key)) ?? null),
    list: vi.fn(async () => [...rows.values()].map(({ history }) => history)),
    append: vi.fn(async (entry: FormalExperimentEntry) => {
      const key = id(entry.history.identity);
      if (rows.has(key)) throw new FormalExperimentError("CONFLICT");
      rows.set(key, entry);
    }),
  };
}

function service() {
  const repo = repository();
  const cases = { findById: vi.fn(async () => fixture.archived) };
  const matrices = { findById: vi.fn(async () => fixture.matrix) };
  return { repo, cases, matrices, imports: createFormalExperimentService({ repository: repo, cases, matrices }) };
}

describe("formal benchmark JSONL", () => {
  it("reads actual runner records, retaining zero timing and counts by role", async () => {
    const parsed = parseFormalBenchmarkArtifact(jsonl(await artifact()));
    expect(parsed.history).toMatchObject({ status: "complete", counts: { planned: 3, actual: 3, succeeded: 3, failed: 0, incomplete: 0 } });
    expect(parsed.history.byRole.evaluation["warm-up"].actual).toBe(1);
    expect(parsed.history.byRole.evaluation.measured.actual).toBe(2);
    expect(parsed.history.attempts[1]).toMatchObject({ status: "succeeded", elapsedMs: 0, result: { baseline: { totalDistanceM: 27 }, hybrid: { totalDistanceM: 24 } } });
  });

  it("retains missing summary, unknown orphan and truncated tail as partial evidence", async () => {
    const records = await artifact();
    const prefix = records.slice(0, 4);
    const bytes = encoder.encode(new TextDecoder().decode(jsonl(prefix)) + '{"version":"formal-benchmark-rec');
    const parsed = parseFormalBenchmarkArtifact(bytes);
    expect(parsed.records).toEqual(prefix);
    expect(parsed.history).toMatchObject({ status: "partial", counts: { planned: 3, actual: 1, incomplete: 2 }, tailBytes: 32 });
    expect(parsed.history.attempts.map(({ status }) => status)).toEqual(["succeeded", "unknown", "unexecuted"]);
  });

  it("rejects a malformed interior line and unsupported version", async () => {
    const [header] = await artifact();
    expect(() => parseFormalBenchmarkArtifact(encoder.encode(JSON.stringify(header) + "\n{invalid\n"))).toThrow();
    expect(() => parseFormalBenchmarkArtifact(jsonl([{ ...header, version: "formal-benchmark-record/v2" }]))).toThrow();
    expect(() => parseFormalBenchmarkArtifact(new Uint8Array([0xff]))).toThrow();
    expect(() => parseFormalBenchmarkArtifact(encoder.encode(JSON.stringify(header) + '\n{"batchId":"a","batch\\u0049d":"b"}'))).toThrow();
    expect(() => parseFormalBenchmarkArtifact(encoder.encode(JSON.stringify(header) + '\n{"type":not_json'))).toThrow();
  });

  it("bounds bytes, nesting and lengths before schema checks", async () => {
    expect(() => parseFormalBenchmarkArtifact(new Uint8Array(formalArtifactLimits.bytes + 1))).toThrow();
    const nesting = '{"deep":' + "[".repeat(formalArtifactLimits.depth + 1) + "0" + "]".repeat(formalArtifactLimits.depth + 1) + "}";
    expect(() => parseFormalBenchmarkArtifact(encoder.encode(nesting))).toThrow(new FormalArtifactError("ARTIFACT_LIMIT", 1));
    expect(() => parseFormalBenchmarkArtifact(encoder.encode(" ".repeat(formalArtifactLimits.headerBytes + 1)))).toThrow();
  });

  it("rejects mixed identities, duplicate slots, reordered records, incorrect schedule and counters", async () => {
    const records = await artifact();
    const first = records[0];
    const last = records.at(-1)!;
    if (first.type !== "batch" || last.type !== "summary") throw new Error("Bad test fixture");
    for (const invalid of [
      [first, { ...records[1], environmentRef: "c20159e9-d334-4676-a718-10baf0025db3" }],
      [...records.slice(0, 3), records[1]],
      [first, records[2], records[1]],
      [{ ...first, schedule: [...first.schedule].reverse() }],
      [...records.slice(0, -1), { ...last, counts: { ...last.counts, failed: 2 } }],
      [...records, last],
    ]) expect(() => parseFormalBenchmarkArtifact(jsonl(invalid))).toThrow();
  });

  it("distinguishes complete with failure from interrupted with an incomplete slot", async () => {
    const failures = parseFormalBenchmarkArtifact(jsonl(await artifact({ timingFailure: true }))).history;
    expect(failures).toMatchObject({ status: "complete", counts: { failed: 3, incomplete: 0 } });
    expect(failures.attempts[0]).toMatchObject({ reason: "INVALID_TIMING", result: null, elapsedMs: null });
    const interrupted = parseFormalBenchmarkArtifact(jsonl(await artifact({ interrupt: true }))).history;
    expect(interrupted).toMatchObject({ status: "interrupted", counts: { actual: 1, incomplete: 2 } });
    expect(interrupted.attempts.map(({ status }) => status)).toEqual(["succeeded", "incomplete", "unexecuted"]);
  });

  it("keeps a zero baseline and its undefined improvement percentage", async () => {
    const { history } = parseFormalBenchmarkArtifact(jsonl(await artifact({ zero: true })));
    expect(history.attempts[0]).toMatchObject({ elapsedMs: 0, result: { improvementPercentage: null, distanceSavedM: 0 } });
    expect(history.datasets[0].zeroPairs).toHaveLength(12);
  });
});

describe("formal experiment import", () => {
  it("reconciles snapshots once per dataset, keeps exact bytes and returns exact replay", async () => {
    const { imports, repo, cases, matrices } = service();
    const bytes = jsonl(await artifact());
    const saved = await imports.importArtifact(bytes);
    expect(saved).toMatchObject({ outcome: "appended", history: { evidence: "snapshot-and-routes-verified" } });
    expect((await imports.importArtifact(bytes)).outcome).toBe("replayed");
    expect(repo.append).toHaveBeenCalledTimes(1);
    expect(cases.findById).toHaveBeenCalledTimes(1);
    expect(matrices.findById).toHaveBeenCalledWith(fixture.matrix.benchmarkCaseId, fixture.matrix.id);
    expect([...repo.rows.values()][0].rawBytes).toEqual(bytes);
    expect(await imports.list()).toHaveLength(1);
    expect(await imports.detail(saved.history.identity)).toEqual(saved.history);
  });

  it("keeps a partial import immutable and allows a distinct execution with the same label", async () => {
    const { imports, repo } = service();
    const records = await artifact();
    await imports.importArtifact(jsonl(records.slice(0, 3)));
    await expect(imports.importArtifact(jsonl(records))).rejects.toMatchObject({ code: "CONFLICT" });
    await imports.importArtifact(jsonl(await artifact()));
    expect(repo.rows.size).toBe(2);
  });

  it("does not expose mutable references to append-only history", async () => {
    const { imports } = service();
    const bytes = jsonl(await artifact());
    const { history } = await imports.importArtifact(bytes);
    history.counts.actual = 999;
    const [recent] = await imports.list();
    recent.counts.actual = 0;
    const replay = await imports.importArtifact(bytes);
    expect(replay.history.counts.actual).toBe(3);
    replay.history.counts.actual = 999;
    expect((await imports.detail(history.identity))?.counts.actual).toBe(3);
  });

  it("rejects corrupt ownership and inconsistent directed costs without appending", async () => {
    const { imports, repo, matrices } = service();
    const records = await artifact();
    matrices.findById.mockResolvedValueOnce({ ...fixture.matrix, benchmarkCaseId: "123" });
    await expect(imports.importArtifact(jsonl(records))).rejects.toMatchObject({ code: "SNAPSHOT_MISMATCH" });
    const tampered = records.map((record) => record.type === "attempt" && record.status === "succeeded"
      ? { ...record, result: { ...record.result, hybrid: { ...record.result.hybrid, totalDistanceM: 23 }, distanceSavedM: 4, improvementPercentage: 4 / 27 * 100 } }
      : record);
    await expect(imports.importArtifact(jsonl(tampered))).rejects.toMatchObject({ code: "RESULT_MISMATCH" });
    expect(repo.append).not.toHaveBeenCalled();
  });

  it("reconciles ambiguous commits read-only and never retries append", async () => {
    const { imports, repo } = service();
    const bytes = jsonl(await artifact());
    repo.append.mockRejectedValueOnce(new FormalExperimentError("COMMIT_UNKNOWN"));
    await expect(imports.importArtifact(bytes)).rejects.toMatchObject({ code: "COMMIT_UNKNOWN" });
    expect(repo.append).toHaveBeenCalledTimes(1);
    expect(repo.findByExecution).toHaveBeenCalledTimes(2);
  });

  it("confirms an ambiguous commit only by matching the stored execution and digest", async () => {
    const { imports, repo } = service();
    const append = repo.append.getMockImplementation()!;
    repo.append.mockImplementationOnce(async (entry) => {
      await append(entry);
      throw new FormalExperimentError("COMMIT_UNKNOWN");
    });
    expect((await imports.importArtifact(jsonl(await artifact()))).outcome).toBe("replayed");
    expect(repo.findByExecution).toHaveBeenCalledTimes(2);
    expect(repo.append).toHaveBeenCalledTimes(1);
  });

  it("retains real determinism-mismatch records and never invokes the solver during import", async () => {
    const solve = vi.spyOn(solver, "nearestNeighborTwoOpt").mockReturnValueOnce({
      algorithm: "NN_2OPT",
      route: [0, 1, 2, 3, 0],
      totalDistanceM: 27,
      diagnostics: { nnInitialDistanceM: 27, twoOptPasses: 1, acceptedImprovements: 0 },
    });
    try {
      const records = await artifact();
      solve.mockClear();
      const { imports } = service();
      const { history } = await imports.importArtifact(jsonl(records));
      expect(history.attempts[1]).toMatchObject({ status: "failed", reason: "DETERMINISM_MISMATCH", result: { hybrid: { totalDistanceM: 24 } } });
      expect(solve).not.toHaveBeenCalled();
    } finally {
      solve.mockRestore();
    }
  });

  it("rejects false determinism claims, stale hashes and altered provider options", async () => {
    const { imports, repo, matrices } = service();
    const records = await artifact();
    const falseMismatch = records.map((record) => record.type === "attempt" && record.runOrdinal === 2
      ? { ...record, status: "failed", reason: "DETERMINISM_MISMATCH" }
      : record.type === "summary" ? {
        ...record,
        counts: { ...record.counts, succeeded: 2, failed: 1 },
        byRole: { ...record.byRole, evaluation: { ...record.byRole.evaluation, measured: { ...record.byRole.evaluation.measured, succeeded: 1, failed: 1 } } },
      } : record);
    await expect(imports.importArtifact(jsonl(falseMismatch))).rejects.toMatchObject({ code: "RESULT_MISMATCH" });
    matrices.findById.mockResolvedValueOnce({ ...fixture.matrix, matrixHash: "a".repeat(64) });
    await expect(imports.importArtifact(jsonl(records))).rejects.toMatchObject({ code: "SNAPSHOT_MISMATCH" });
    const optionsChanged = records.map((record) => record.type === "batch" ? {
      ...record, plan: { ...record.plan, provider: { ...record.plan.provider, options: { ...record.plan.provider.options, snapRadiusM: 2 } } },
    } : record);
    await expect(imports.importArtifact(jsonl(optionsChanged))).rejects.toMatchObject({ code: "SNAPSHOT_MISMATCH" });
    expect(repo.append).not.toHaveBeenCalled();
  });
});
