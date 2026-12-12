import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeLocalArtifact } from "@/application/optimization/local-artifact-results";
import LocalArtifactResults from "@/components/results/local-artifact-results";
import { formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";
import { buildFormalBenchmarkSchedule, formalBenchmarkPlan } from "@/lib/validation/formal-benchmark-plan";

const timestamp = "2026-01-01T12:00:00.000Z";
const counts = (planned = 0, succeeded = planned, failed = 0) => ({
  planned, actual: succeeded + failed, succeeded, failed, incomplete: planned - succeeded - failed,
});

function syntheticArtifact(options: { duplicateHash?: boolean; sharedOrder?: boolean; duplicateCase?: boolean; partial?: boolean; pilotOnly?: boolean; falseRoute?: boolean; repetitions?: number } = {}) {
  const specs = options.pilotOnly ? [{ id: "pilot", orders: 2, role: "pilot" }] : [
    { id: "pilot", orders: 2, role: "pilot" },
    { id: "alpha", orders: 2, role: "evaluation" },
    { id: "beta", orders: 2, role: "evaluation" },
    { id: "gamma", orders: 3, role: "evaluation" },
  ];
  const datasets = specs.map(({ id, orders, role }, index) => ({
    datasetId: id, role, benchmarkCaseId: String(options.duplicateCase && index === 2 ? 2 : index + 1),
    distanceMatrixId: String(index + 11), inputHash: String(index + 1).repeat(64),
    matrixHash: String(options.duplicateHash && index === 2 ? 7 : index + 6).repeat(64).slice(0, 64),
    nodeOrder: [
      { index: 0, kind: "depot", id: "500" },
      ...Array.from({ length: orders }, (_, order) => ({
        index: order + 1, kind: "order", id: String(1000 + (options.sharedOrder && index === 2 ? 1 : index) * 10 + order),
      })),
    ],
  }));
  const provider = { id: "just-routing", profile: "driving", options: { annotations: "distance", generateHints: false, snapRadiusM: 20 } };
  const repetitions = options.repetitions ?? 3;
  const inputPlan = { version: "formal-benchmark-plan/v1", batchId: "synthetic-run", algorithm: "NN_2OPT",
    algorithmVersion: "nn-two-opt/v1", provider, warmups: 1, repetitions, datasets };
  // Generate a valid canonical schedule first when testing a deliberately invalid plan.
  const schedulePlan = { ...inputPlan, datasets: datasets.map((dataset, index) => ({ ...dataset, benchmarkCaseId: String(index + 1) })) };
  const schedule = buildFormalBenchmarkSchedule(formalBenchmarkPlan.parse(schedulePlan));
  const common = { version: "formal-benchmark-record/v1", batchId: inputPlan.batchId, environmentRef: "b0000000-0000-4000-8000-000000000001" };
  const header = {
    ...common, type: "batch", startedAt: timestamp, plan: inputPlan, schedule,
    environment: { os: { platform: "test", release: "1", arch: "test" }, cpuModels: [], logicalCpuCount: null,
      ramBytes: 0, runtime: "Node.js", nodeVersion: "24.0.0", git: { commit: "a".repeat(40), dirty: false },
      timer: { source: "performance.now", unit: "millisecond", monotonic: true, effectiveResolutionMs: null } },
    datasets: specs.map(({ id, orders }) => ({
      datasetId: id, endpoint: "https://api.justrouting.tech/", unit: "meter", directed: true, version: "distance-matrix/v1",
      provenance: { generatedAt: timestamp, apiVersion: "v1", actualProvider: "just-routing", generationMode: "research",
        dataVersion: null, softwareVersion: null, networkExtract: null, codeRevision: null },
      zeroPairs: [],
      source: { benchmarkInputVersion: "benchmark-case-input/v1", frozenAt: timestamp, actualOrderCount: orders,
        configuredCustomerCount: 8, generationSeed: null, generatorVersion: null },
    })),
  };
  const records: object[] = [header];
  for (const slot of schedule) {
    const dataset = datasets.find((d) => d.datasetId === slot.datasetId)!;
    const identity = { ...common, ...slot, benchmarkCaseId: dataset.benchmarkCaseId, distanceMatrixId: dataset.distanceMatrixId,
      inputHash: dataset.inputHash, matrixHash: dataset.matrixHash, actualProvider: provider.id, profile: provider.profile,
      algorithm: inputPlan.algorithm, algorithmVersion: inputPlan.algorithmVersion, startedAt: timestamp };
    records.push({ ...identity, type: "attempt-start" });
    if (options.partial && slot.datasetId === "beta" && slot.runRole === "measured") break;
    const route = [...dataset.nodeOrder.map(({ index }) => index), 0];
    const { datasetId, roleOrdinal, runRole } = slot;
    const warmup = runRole === "warm-up";
    const failed = !warmup && datasetId === "beta" && roleOrdinal > 1;
    const baseline = warmup ? 1000 : datasetId === "gamma" ? 0 : datasetId === "beta" ? 20 : 100.005;
    const hybrid = datasetId === "alpha" || datasetId === "pilot" ? baseline / 2 : baseline;
    const saved = baseline - hybrid;
    const result = { baseline: { route, totalDistanceM: baseline }, hybrid: { route, totalDistanceM: hybrid },
      customerCount: route.length - 2, distanceSavedM: saved, improvementPercentage: baseline === 0 ? null : (saved / baseline) * 100,
      routeValid: !options.falseRoute, twoOptPasses: saved > 0 ? 2 : 1, acceptedImprovements: saved > 0 ? 1 : 0 };
    records.push({
      ...identity, type: "attempt", completedAt: timestamp,
      status: failed ? "failed" : "succeeded", reason: failed ? "DETERMINISM_MISMATCH" : null,
      elapsedMs: failed || warmup ? 900 : datasetId === "alpha" ? 0.123456 : 0, result,
    });
  }
  const failedCount = options.pilotOnly ? 0 : repetitions - 1;
  const planned = specs.length * (repetitions + 1);
  if (!options.partial) records.push({
    ...common, type: "summary", status: "complete", completedAt: timestamp,
    counts: counts(planned, planned - failedCount, failedCount),
    byRole: { pilot: { "warm-up": counts(1), measured: counts(repetitions) },
      evaluation: options.pilotOnly ? { "warm-up": counts(), measured: counts() }
        : { "warm-up": counts(3), measured: counts(repetitions * 3, repetitions * 3 - failedCount, failedCount) } },
  });
  return new TextEncoder().encode(records.map((record) => JSON.stringify(record)).join("\n") + "\n");
}

describe("local artifact projector", () => {
  it("uses successful measured values, equal dataset weights, actual Order counts and metric denominators", () => {
    const result = analyzeLocalArtifact(syntheticArtifact());
    expect(result.evidence).toBe("preliminary");
    expect(result.datasets.map(({ dataset }) => dataset.datasetId)).toEqual(["pilot", "alpha", "beta", "gamma"]);
    const [, alpha, beta, gamma] = result.datasets;
    expect(alpha.metrics.baselineDistanceM).toEqual({ mean: 100.005, sampleCount: 3 });
    expect(alpha.metrics.elapsedMs.mean).toBe(0.123456);
    expect(beta.measured).toMatchObject({ planned: 3, actual: 3, succeeded: 1, failed: 2 });
    expect(beta.metrics.elapsedMs).toEqual({ mean: 0, sampleCount: 1 });
    expect(gamma.metrics.improvementPercentage).toEqual({ mean: null, sampleCount: 0 });
    expect(result.failedAttempts).toHaveLength(2);
    expect(result.failedAttempts[0]).toMatchObject({ elapsedMs: 900, status: "failed" });
    expect(result.evaluation.kind).toBe("available");
    if (result.evaluation.kind !== "available") throw new Error("Expected size groups");
    expect(result.evaluation.groups[0]).toMatchObject({
      orderCount: 2, datasetCount: 2, measuredSuccessCount: 4,
      metrics: { improvementPercentage: { mean: 25, sampleCount: 2, attemptCount: 4 },
        elapsedMs: { mean: 0.061728, sampleCount: 2, attemptCount: 4 } },
    });
    expect(result.evaluation.groups[1].metrics.improvementPercentage).toEqual({ mean: null, sampleCount: 0, attemptCount: 0 });
  });

  it("keeps partial unknown and unexecuted slots separate from measured outcomes", () => {
    const result = analyzeLocalArtifact(syntheticArtifact({ partial: true }));
    expect(result.status).toBe("partial");
    expect(result.datasets[2].measured).toMatchObject({ planned: 3, actual: 0, unknown: 1, unexecuted: 2 });
    expect(result.datasets[3].warmup).toMatchObject({ planned: 1, actual: 0, unexecuted: 1 });
    expect(result.datasets[2].metrics.elapsedMs.sampleCount).toBe(0);
  });

  it("retains per-dataset analysis while blocking aggregation of a duplicate hash or overlapping Orders", () => {
    for (const options of [{ duplicateHash: true }, { sharedOrder: true }]) {
      const result = analyzeLocalArtifact(syntheticArtifact(options));
      expect(result.evaluation.kind).toBe("duplicate");
      expect(result.datasets).toHaveLength(4);
    }
    expect(() => analyzeLocalArtifact(syntheticArtifact({ duplicateCase: true }))).toThrow();
  });

  it("keeps pilot-only data separate and rejects route flags outside the v1 schema", () => {
    expect(analyzeLocalArtifact(syntheticArtifact({ pilotOnly: true })).evaluation.kind).toBe("empty");
    expect(() => analyzeLocalArtifact(syntheticArtifact({ falseRoute: true }))).toThrow();
  });
});

function localFile(bytes: Uint8Array, name = "synthetic.jsonl") {
  const file = new File(["synthetic"], name);
  Object.defineProperty(file, "arrayBuffer", { value: vi.fn(async () => bytes.slice().buffer) });
  return file;
}

function choose(file: File) {
  fireEvent.change(screen.getByLabelText("File JSONL"), { target: { files: [file] } });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Validasi dan analisis" }));
}

describe("Results local file interface", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("requires explicit validation, uses no network or persistence, and shows accessible figures and tables", async () => {
    const fetch = vi.fn();
    const storage = vi.spyOn(Storage.prototype, "setItem");
    vi.stubGlobal("fetch", fetch);
    render(<LocalArtifactResults />);
    expect(screen.getByText(/Pilih satu file JSONL/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Validasi dan analisis" })).toBeDisabled();
    const file = localFile(syntheticArtifact());
    choose(file);
    expect(file.arrayBuffer).not.toHaveBeenCalled();
    submit();
    const datasetTable = await screen.findByRole("table", { name: "Metrik per dataset" });
    expect(within(datasetTable).getByRole("rowheader", { name: "alpha · Evaluasi" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Ringkasan evaluasi per ukuran Order" })).toBeInTheDocument();
    expect(screen.getByRole("figure", { name: /Jarak NN dan Hybrid/i })).toBeInTheDocument();
    const improvementChart = screen.getByRole("figure", { name: /Perbaikan jarak/i });
    expect(within(improvementChart).queryByText("gamma")).not.toBeInTheDocument();
    expect(within(improvementChart).getByText("0%")).toBeInTheDocument();
    expect(screen.getByText("preliminary")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Analisis artefak siap.");
    fireEvent.click(screen.getByText("Audit percobaan gagal (2)"));
    expect(screen.getByRole("table", { name: "Audit percobaan gagal" })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(storage).not.toHaveBeenCalled();
  });

  it("clears previous results when selecting and rejects unsupported or oversized files", async () => {
    render(<LocalArtifactResults />);
    choose(localFile(syntheticArtifact()));
    submit();
    await screen.findByRole("table", { name: "Metrik per dataset" });
    choose(localFile(new TextEncoder().encode('{"version":"unsupported/v9"}\n')));
    expect(screen.queryByRole("table", { name: "Metrik per dataset" })).not.toBeInTheDocument();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(/tidak valid|belum didukung/i);
    const large = localFile(syntheticArtifact());
    Object.defineProperty(large, "size", { value: formalArtifactLimits.bytes + 1 });
    choose(large);
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(/batas/i);
    expect(large.arrayBuffer).not.toHaveBeenCalled();
  });

  it("ignores a stale read after a new selection fails", async () => {
    render(<LocalArtifactResults />);
    const slow = new File([], "slow.jsonl");
    let finish!: (buffer: ArrayBuffer) => void;
    Object.defineProperty(slow, "arrayBuffer", { value: () => new Promise<ArrayBuffer>((resolve) => { finish = resolve; }) });
    choose(slow);
    submit();
    choose(localFile(new TextEncoder().encode("invalid\n")));
    submit();
    await screen.findByRole("alert");
    finish(syntheticArtifact().buffer);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/tidak valid/i));
    expect(screen.queryByRole("table", { name: "Metrik per dataset" })).not.toBeInTheDocument();
  });

  it("shows a partial artifact and explains why a duplicate-source aggregate is unavailable", async () => {
    render(<LocalArtifactResults />);
    choose(localFile(syntheticArtifact({ partial: true, sharedOrder: true })));
    submit();
    expect(await screen.findByText("Parsial")).toBeInTheDocument();
    expect(screen.getByText(/identitas sumber berulang/i)).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Ringkasan evaluasi per ukuran Order" })).not.toBeInTheDocument();
  });

  it("paginates failed observations while keeping them available locally for audit", async () => {
    render(<LocalArtifactResults />);
    choose(localFile(syntheticArtifact({ repetitions: 27 })));
    submit();
    fireEvent.click(await screen.findByText("Audit percobaan gagal (26)"));
    const audit = screen.getByRole("table", { name: "Audit percobaan gagal" });
    expect(within(audit).getAllByRole("rowheader")).toHaveLength(25);
    fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
    expect(within(audit).getAllByRole("rowheader")).toHaveLength(1);
  });
});
