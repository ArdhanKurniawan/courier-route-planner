"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  BenchmarkResponseError,
  fetchBenchmark,
} from "@/components/benchmark-cases/benchmark-client";
import { depotId } from "@/lib/validation/depot";
import type {
  StoredExperiment,
  StoredExperimentAttempt,
} from "@/lib/validation/optimization-result";

const endpoint = "/api/experiments";
const storageKey = "crp:pending-optimization/v1";
const storageEvent = "crp:pending-optimization-changed";
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const identity = z.object({
  benchmarkCaseId: depotId,
  distanceMatrixId: depotId,
  expectedInputHash: hash,
  expectedMatrixHash: hash,
});
type Identity = z.infer<typeof identity>;
const selection = identity.extend({ requestId: z.uuid(), attemptId: z.uuid() });
const createRequest = selection.extend({ stage: z.literal("create") });
const persistedRequest = selection.extend({
  stage: z.enum(["ready", "attempt", "saved"]),
  experimentId: depotId,
});
const pendingSchema = z.union([createRequest, persistedRequest]);
type Pending = z.infer<typeof pendingSchema>;
type Persisted = z.infer<typeof persistedRequest>;

const metrics = z.object({
  baselineDistanceM: z.number().nonnegative(),
  hybridDistanceM: z.number().nonnegative(),
  distanceSavedM: z.number().nonnegative(),
  improvementPercentage: z.number().min(0).max(100).nullable(),
  executionTimeMs: z.number().nonnegative(),
  customerCount: z.number().int().positive(),
  visitedCustomerCount: z.number().int().positive(),
  routeValid: z.literal(true),
  twoOptPasses: z.number().int().nonnegative(),
  acceptedImprovements: z.number().int().nonnegative(),
});
const routes = z
  .array(
    z.object({
      routeKind: z.enum(["baseline", "hybrid"]),
      nodeIndex: z.number().int().nonnegative(),
    }),
  )
  .min(6)
  .max(104);
const failures = [
  "ALGORITHM_INVALID_ROUTE",
  "ALGORITHM_NUMERICAL_ERROR",
  "BENCHMARK_RUN_FAILED",
] as const;

const uncertain =
  "Hasil permintaan belum pasti. Periksa hasil tersimpan dengan UUID yang sama.";
const rejections: Readonly<Record<string, readonly [number, string]>> = {
  UNAUTHORIZED: [401, "Sesi berakhir. Silakan login kembali."],
  FORBIDDEN: [403, "Akses optimasi ditolak."],
  INVALID_INPUT: [400, "Identitas permintaan optimasi tidak valid."],
  BENCHMARK_INPUT_MISMATCH: [
    409,
    "Snapshot tidak tersedia atau hash berubah. Pilih ulang input yang tersimpan.",
  ],
  EXPERIMENT_NOT_FOUND: [404, "Eksperimen tidak ditemukan."],
  REQUEST_CONFLICT: [409, "Konflik UUID permintaan optimasi."],
  ATTEMPT_CONFLICT: [
    409,
    "Konflik slot percobaan. Periksa hasil eksperimen yang tersimpan.",
  ],
};

function subscribe(listener: () => void) {
  window.addEventListener(storageEvent, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(storageEvent, listener);
    window.removeEventListener("storage", listener);
  };
}

function readStorage() {
  try {
    return window.sessionStorage.getItem(storageKey);
  } catch {
    return ""; // Fail closed when the browser cannot retain the recovery UUIDs.
  }
}

function parsePending(raw: string | null | undefined) {
  if (!raw) return undefined;
  try {
    const result = pendingSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

function savePending(pending: Pending | null) {
  if (pending)
    window.sessionStorage.setItem(storageKey, JSON.stringify(pending));
  else window.sessionStorage.removeItem(storageKey);
  window.dispatchEvent(new Event(storageEvent));
}

function post(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function attemptEndpoint({ experimentId }: Persisted) {
  return endpoint + "/" + encodeURIComponent(experimentId) + "/attempts";
}

function verifyExperiment(result: StoredExperiment | null, request: Pending) {
  if (
    !result ||
    !depotId.safeParse(result.id).success ||
    result.requestId !== request.requestId ||
    result.benchmarkCaseId !== request.benchmarkCaseId ||
    result.distanceMatrixId !== request.distanceMatrixId ||
    result.inputHash !== request.expectedInputHash ||
    result.matrixHash !== request.expectedMatrixHash ||
    result.algorithm !== "NN_2OPT" ||
    result.algorithmVersion !== "nn-two-opt/v1"
  )
    throw new Error("Unexpected experiment receipt.");
  return result.id;
}

function verifyAttempt(
  result: StoredExperimentAttempt | null,
  request: Persisted,
) {
  if (
    !result ||
    !depotId.safeParse(result.id).success ||
    result.experimentId !== request.experimentId ||
    result.benchmarkCaseId !== request.benchmarkCaseId ||
    result.requestId !== request.attemptId ||
    result.runNumber !== 1 ||
    result.attemptNumber !== 1 ||
    result.timingKind !== "operational-demo"
  )
    throw new Error("Unexpected attempt receipt.");
  const valid =
    result.status === "succeeded"
      ? result.failureCode === null &&
        metrics.safeParse(result.metrics).success &&
        routes.safeParse(result.routePoints).success
      : result.status === "failed" &&
        failures.includes(result.failureCode) &&
        result.metrics === null &&
        Array.isArray(result.routePoints) &&
        result.routePoints.length === 0;
  if (!valid) throw new Error("Invalid attempt receipt.");
  return result;
}

function initialStorage() {
  return undefined;
}

export function useOptimizationRequest() {
  const router = useRouter();
  const raw = useSyncExternalStore(subscribe, readStorage, initialStorage);
  const pending = parsePending(raw);
  const locked = useRef(false);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const [operation, setOperation] = useState<"run" | "read" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<StoredExperimentAttempt | null>(null);

  async function exclusively(
    kind: "run" | "read",
    action: () => Promise<void>,
  ) {
    if (locked.current) return;
    locked.current = true;
    setOperation(kind);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      if (!mounted.current) return;
      const http = error instanceof BenchmarkResponseError ? error : null;
      const rejection =
        http?.code && Object.hasOwn(rejections, http.code)
          ? rejections[http.code]
          : null;
      if (kind === "run" && rejection && rejection[0] === http?.status) {
        try {
          const current = parsePending(readStorage());
          const attempt = current?.stage === "attempt" ? current : null;
          // Admin authorization runs before the attempt service. A denied
          // attempt can be resumed explicitly on the same stored experiment.
          const resumeAfterLogin = attempt !== null && http.status === 401;
          savePending(resumeAfterLogin ? { ...attempt, stage: "ready" } : null);
          setNotice(
            attempt && http.status === 409
              ? rejection[1] + " Eksperimen #" + attempt.experimentId + "."
              : rejection[1],
          );
        } catch {
          setNotice(uncertain);
        }
      } else {
        setNotice(
          kind === "run"
            ? uncertain
            : "Hasil belum dapat dibaca ulang. UUID permintaan tetap tersimpan.",
        );
      }
      if (http?.status === 401) router.replace("/login");
    } finally {
      locked.current = false;
      if (mounted.current) setOperation(null);
    }
  }

  function acceptResult(
    data: StoredExperimentAttempt | null,
    request: Persisted,
  ) {
    const receipt = verifyAttempt(data, request);
    if (!mounted.current) return;
    savePending({ ...request, stage: "saved" });
    setResult(receipt);
  }

  async function execute(request: Persisted) {
    savePending({ ...request, stage: "attempt" });
    const { data } = await fetchBenchmark<{ data: StoredExperimentAttempt }>(
      attemptEndpoint(request),
      post({ requestId: request.attemptId, runNumber: 1, attemptNumber: 1 }),
    );
    acceptResult(data, request);
  }

  function start(input: Identity) {
    if (readStorage() !== null) return;
    return exclusively("run", async () => {
      let request: Pending;
      try {
        request = {
          ...input,
          stage: "create",
          requestId: crypto.randomUUID(),
          attemptId: crypto.randomUUID(),
        };
        savePending(request);
      } catch {
        setNotice(
          "Penyimpanan sesi atau UUID tidak tersedia. Permintaan belum dikirim.",
        );
        return;
      }
      const { data } = await fetchBenchmark<{ data: StoredExperiment }>(
        endpoint,
        post({ ...input, requestId: request.requestId }),
      );
      const experimentId = verifyExperiment(data, request);
      if (!mounted.current) return;
      const ready = { ...request, stage: "ready" as const, experimentId };
      savePending(ready);
      await execute(ready);
    });
  }

  function resume() {
    const request = parsePending(readStorage());
    if (request?.stage !== "ready") return;
    return exclusively("run", () => execute(request));
  }

  function readback() {
    const request = parsePending(readStorage());
    if (!request || request.stage === "ready") return;
    return exclusively("read", async () => {
      const base =
        request.stage === "create" ? endpoint : attemptEndpoint(request);
      const requestId =
        request.stage === "create" ? request.requestId : request.attemptId;
      const url = base + "?" + new URLSearchParams({ requestId });
      if (request.stage === "create") {
        const { data } = await fetchBenchmark<{
          data: StoredExperiment | null;
        }>(url);
        if (!mounted.current) return;
        if (data === null) {
          setNotice(
            "Eksperimen belum ditemukan. UUID permintaan tetap tersimpan.",
          );
          return;
        }
        const experimentId = verifyExperiment(data, request);
        savePending({ ...request, stage: "ready", experimentId });
      } else {
        const { data } = await fetchBenchmark<{
          data: StoredExperimentAttempt | null;
        }>(url);
        if (!mounted.current) return;
        if (data === null) {
          setNotice("Hasil belum ditemukan. UUID permintaan tetap tersimpan.");
          return;
        }
        acceptResult(data, request);
      }
    });
  }

  function clearResult() {
    if (parsePending(readStorage())?.stage !== "saved" || locked.current)
      return;
    try {
      savePending(null);
      setResult(null);
      setNotice(null);
    } catch {
      setNotice("Penyimpanan sesi tidak dapat diperbarui.");
    }
  }

  return {
    pending,
    operation,
    notice,
    result,
    start,
    resume,
    readback,
    clearResult,
    blockedStorage: raw != null && !pending,
    canStart: raw === null && !operation,
  };
}
