import { validateClosedTour } from "@/domain/route-validator";
import { buildFormalBenchmarkSchedule, formalAttemptLimit, type FormalAttemptSlot } from "./formal-benchmark-plan";
import { formalRecordSchema, type FormalArtifactAttempt, type FormalArtifactCounts, type FormalArtifactHeader, type FormalArtifactRecord } from "./formal-benchmark-record";

// At the v1 maximum the header can contain 64 × 51 × 50 directed zero pairs.
export const formalArtifactLimits = Object.freeze({
  bytes: 12 * 1024 * 1024,
  headerBytes: 5 * 1024 * 1024,
  recordBytes: 8 * 1024,
  records: formalAttemptLimit * 2 + 2,
  depth: 12,
});

export class FormalArtifactError extends Error {
  constructor(readonly code: "INVALID_ARTIFACT" | "ARTIFACT_LIMIT", readonly line?: number) {
    super(code);
    this.name = "FormalArtifactError";
  }
}

class TruncatedLine extends Error {}

// Screen depth, token count and duplicate JSON keys before allocating parsed objects.
// EOF is recoverable only while consuming a syntactically possible record prefix.
function readJsonLine(text: string, tokenLimit: number): unknown {
  let index = 0;
  let tokens = 0;
  const invalid = () => { throw new FormalArtifactError("INVALID_ARTIFACT"); };
  const space = () => { while (/[ \r\t]/u.test(text[index] ?? "")) index++; };
  const peek = () => {
    if (index === text.length) throw new TruncatedLine();
    return text[index];
  };
  const take = (expected: string) => {
    if (peek() !== expected) invalid();
    index++;
  };
  const string = () => {
    const start = index;
    take('"');
    for (;;) {
      const next = peek();
      index++;
      if (next === '"') return text.slice(start, index);
      if (next === "\\") {
        const escape = peek();
        index++;
        if (escape === "u") {
          for (let digit = 0; digit < 4; digit++) {
            if (!/[0-9a-f]/iu.test(peek())) invalid();
            index++;
          }
        } else if (!'"\\/bfnrt'.includes(escape)) invalid();
      } else if (next.charCodeAt(0) < 0x20) invalid();
    }
  };
  const digits = () => {
    if (!/[0-9]/u.test(peek())) invalid();
    while (/[0-9]/u.test(text[index] ?? "")) index++;
  };
  const number = () => {
    if (peek() === "-") index++;
    if (peek() === "0") index++;
    else digits();
    if (text[index] === ".") {
      index++;
      digits();
    }
    if (/[eE]/u.test(text[index] ?? "")) {
      index++;
      if (/[+-]/u.test(text[index] ?? "")) index++;
      digits();
    }
  };
  function container(depth: number, object: boolean) {
    const closing = object ? "}" : "]";
    const keys = object ? new Set<string>() : null;
    index++;
    space();
    if (peek() === closing) { index++; return; }
    for (;;) {
      if (keys) {
        const key: string = JSON.parse(string());
        if (keys.has(key)) invalid();
        keys.add(key);
        space();
        take(":");
      }
      value(depth + 1);
      space();
      if (peek() === closing) { index++; return; }
      take(",");
      space();
    }
  }
  function value(depth: number) {
    if (++tokens > tokenLimit || depth > formalArtifactLimits.depth)
      throw new FormalArtifactError("ARTIFACT_LIMIT");
    space();
    const char = peek();
    if (char === "{" || char === "[") container(depth, char === "{");
    else if (char === '"') string();
    else if (char === "-" || /[0-9]/u.test(char)) number();
    else {
      const literal = char === "t" ? "true" : char === "f" ? "false" : char === "n" ? "null" : null;
      if (literal === null) return invalid();
      for (const character of literal) take(character);
    }
  }
  space();
  if (text[index] !== "{") return invalid();
  value(1);
  space();
  if (index !== text.length) return invalid();
  return JSON.parse(text) as unknown;
}

function readRecords(bytes: Uint8Array) {
  if (bytes.byteLength > formalArtifactLimits.bytes) throw new FormalArtifactError("ARTIFACT_LIMIT");
  const records: FormalArtifactRecord[] = [];
  const decode = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let tailBytes = 0;
  for (let offset = 0; offset < bytes.length;) {
    const line = records.length + 1;
    const newline = bytes.indexOf(10, offset);
    const end = newline < 0 ? bytes.length : newline;
    const length = end - offset;
    if (line > formalArtifactLimits.records || length > (line === 1 ? formalArtifactLimits.headerBytes : formalArtifactLimits.recordBytes))
      throw new FormalArtifactError("ARTIFACT_LIMIT", line);
    try {
      const raw = readJsonLine(decode.decode(bytes.subarray(offset, end)), line === 1 ? 600_000 : 1_024);
      const record = formalRecordSchema.safeParse(raw);
      if (!record.success) throw new FormalArtifactError("INVALID_ARTIFACT");
      records.push(record.data);
    } catch (error) {
      if (error instanceof TruncatedLine && newline < 0 && records[0]?.type === "batch" && records.at(-1)?.type !== "summary") {
        tailBytes = length;
        break;
      }
      throw new FormalArtifactError(error instanceof FormalArtifactError ? error.code : "INVALID_ARTIFACT", line);
    }
    offset = end + 1;
  }
  return { records, tailBytes };
}

export type FormalExecutionIdentity = Readonly<{ batchId: string; environmentRef: string }>;
type MissingAttempt = FormalAttemptSlot & Readonly<{
  status: "unknown" | "unexecuted";
  startedAt: string | null;
  completedAt: null;
  reason: null;
  elapsedMs: null;
  result: null;
}>;
export type FormalAttemptView = FormalArtifactAttempt | MissingAttempt;
export type FormalHistory = Readonly<{
  identity: FormalExecutionIdentity;
  evidence: "preliminary" | "snapshot-and-routes-verified";
  status: "complete" | "interrupted" | "partial";
  startedAt: string;
  completedAt: string | null;
  observedRecords: number;
  tailBytes: number;
  plan: FormalArtifactHeader["plan"];
  datasets: FormalArtifactHeader["datasets"];
  environment: FormalArtifactHeader["environment"];
  counts: FormalArtifactCounts;
  byRole: Record<FormalAttemptSlot["datasetRole"], Record<FormalAttemptSlot["runRole"], FormalArtifactCounts>>;
  attempts: readonly FormalAttemptView[];
}>;

const slotKeys = ["datasetId", "datasetRole", "runRole", "runOrdinal", "roleOrdinal", "attemptOrdinal"] as const;
const sameSlot = (left: FormalAttemptSlot, right: FormalAttemptSlot) => slotKeys.every((field) => left[field] === right[field]);

function verifyHeader(header: FormalArtifactHeader) {
  const { plan } = header;
  const schedule = buildFormalBenchmarkSchedule(plan);
  if (header.batchId !== plan.batchId || header.schedule.length !== schedule.length ||
      !schedule.every((slot, index) => sameSlot(slot, header.schedule[index])) ||
      header.datasets.length !== plan.datasets.length) throw new FormalArtifactError("INVALID_ARTIFACT", 1);

  for (const [index, dataset] of plan.datasets.entries()) {
    const evidence = header.datasets[index];
    const size = dataset.nodeOrder.length;
    const endpoint = plan.provider.id === "just-routing" ? "https://api.justrouting.tech/" : "https://api.osrmplus.com/";
    const orders = dataset.nodeOrder.slice(1);
    if (dataset.datasetId !== evidence.datasetId || evidence.provenance.actualProvider !== plan.provider.id ||
        evidence.endpoint !== endpoint || evidence.source.actualOrderCount !== size - 1 ||
        !dataset.nodeOrder.every((node, position) => node.index === position && node.kind === (position === 0 ? "depot" : "order")) ||
        !orders.every(({ id }, position) => position === 0 || BigInt(orders[position - 1].id) < BigInt(id)))
      throw new FormalArtifactError("INVALID_ARTIFACT", 1);
    let previous = -1;
    for (const { from, to } of evidence.zeroPairs) {
      const position = from * size + to;
      if (from === to || from >= size || to >= size || position <= previous)
        throw new FormalArtifactError("INVALID_ARTIFACT", 1);
      previous = position;
    }
  }
  return schedule;
}

function verifyAttemptResult(attempt: FormalArtifactAttempt, pointCount: number) {
  const { result } = attempt;
  if (!result) return;
  validateClosedTour(result.baseline.route, pointCount);
  validateClosedTour(result.hybrid.route, pointCount);
  const initial = result.baseline.totalDistanceM;
  const saved = initial - result.hybrid.totalDistanceM;
  if (result.customerCount !== pointCount - 1 || result.distanceSavedM !== saved ||
      result.improvementPercentage !== (initial === 0 ? null : saved / initial * 100) ||
      (saved > 0) !== (result.acceptedImprovements > 0) ||
      result.twoOptPasses !== (pointCount > 2 ? result.acceptedImprovements + 1 : 0))
    throw new FormalArtifactError("INVALID_ARTIFACT");
}

function newCounts(): FormalArtifactCounts {
  return { planned: 0, actual: 0, succeeded: 0, failed: 0, incomplete: 0 };
}

function countAttempts(attempts: readonly FormalAttemptView[]) {
  const counts = newCounts();
  const byRole = {
    pilot: { "warm-up": newCounts(), measured: newCounts() },
    evaluation: { "warm-up": newCounts(), measured: newCounts() },
  };
  for (const attempt of attempts) {
    for (const counter of [counts, byRole[attempt.datasetRole][attempt.runRole]]) {
      counter.planned++;
      if (attempt.status === "succeeded" || attempt.status === "failed") {
        counter.actual++;
        counter[attempt.status]++;
      } else counter.incomplete++;
    }
  }
  return { counts, byRole };
}

const equalCounts = (left: FormalArtifactCounts, right: FormalArtifactCounts) =>
  (["planned", "actual", "succeeded", "failed", "incomplete"] as const).every((key) => left[key] === right[key]);

export function parseFormalBenchmarkArtifact(bytes: Uint8Array) {
  const { records, tailBytes } = readRecords(bytes);
  const [header, ...events] = records;
  if (header?.type !== "batch") throw new FormalArtifactError("INVALID_ARTIFACT", 1);
  let schedule: ReturnType<typeof verifyHeader>;
  try { schedule = verifyHeader(header); }
  catch { throw new FormalArtifactError("INVALID_ARTIFACT", 1); }
  const datasets = new Map(header.plan.datasets.map((item) => [item.datasetId, item]));
  const attempts: FormalAttemptView[] = [];
  let pending: Extract<FormalArtifactRecord, { type: "attempt-start" }> | undefined;
  let summary: Extract<FormalArtifactRecord, { type: "summary" }> | undefined;

  for (const [offset, record] of events.entries()) {
    const reject = () => { throw new FormalArtifactError("INVALID_ARTIFACT", offset + 2); };
    if (summary || record.type === "batch" || record.batchId !== header.batchId || record.environmentRef !== header.environmentRef) return reject();
    if (record.type === "summary") {
      if (pending) return reject();
      summary = record;
      continue;
    }
    const slot = schedule[attempts.length];
    const dataset = datasets.get(record.datasetId);
    if (!slot || !dataset || attempts.at(-1)?.status === "incomplete" || !sameSlot(slot, record) ||
        record.benchmarkCaseId !== dataset.benchmarkCaseId || record.distanceMatrixId !== dataset.distanceMatrixId ||
        record.inputHash !== dataset.inputHash || record.matrixHash !== dataset.matrixHash ||
        record.actualProvider !== header.plan.provider.id || record.profile !== header.plan.provider.profile)
      return reject();
    if (record.type === "attempt-start") {
      if (pending) return reject();
      pending = record;
    } else {
      if (!pending || record.startedAt !== pending.startedAt) return reject();
      try { verifyAttemptResult(record, dataset.nodeOrder.length); }
      catch { return reject(); }
      attempts.push(record);
      pending = undefined;
    }
  }

  for (const slot of schedule.slice(attempts.length)) {
    const start = pending?.runOrdinal === slot.runOrdinal ? pending : undefined;
    attempts.push({ ...slot, status: start ? "unknown" : "unexecuted", startedAt: start?.startedAt ?? null,
      completedAt: null, reason: null, elapsedMs: null, result: null });
  }
  const { counts, byRole } = countAttempts(attempts);
  if (summary && (summary.status !== (counts.incomplete ? "interrupted" : "complete") || !equalCounts(summary.counts, counts) ||
      !(["pilot", "evaluation"] as const).every((group) => (["warm-up", "measured"] as const).every((role) =>
        equalCounts(summary.byRole[group][role], byRole[group][role])))))
    throw new FormalArtifactError("INVALID_ARTIFACT", records.length);

  const history: FormalHistory = {
    identity: { batchId: header.batchId, environmentRef: header.environmentRef },
    evidence: "preliminary",
    status: summary?.status ?? "partial",
    startedAt: header.startedAt,
    completedAt: summary?.completedAt ?? null,
    observedRecords: records.length,
    tailBytes,
    plan: header.plan,
    datasets: header.datasets,
    environment: header.environment,
    counts, byRole, attempts,
  };
  return { header, records, history };
}
