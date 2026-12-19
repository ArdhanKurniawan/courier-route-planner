"use client";

import Link from "next/link";
import { useState } from "react";
import { useBenchmarkRead } from "@/components/benchmark-cases/benchmark-client";
import { FrozenTime } from "@/components/benchmark-cases/benchmark-snapshot";
import {
  isMatrixProviderId,
  isStoredMatrix,
  matrixProviderLabel,
} from "@/components/distance-matrices/distance-matrix-client";
import Button from "@/components/ui/button/Button";
import type { BenchmarkCaseSummary } from "@/lib/validation/benchmark-case";
import { depotId } from "@/lib/validation/depot";
import type {
  DistanceMatrixSummary,
  StoredDistanceMatrix,
} from "@/lib/validation/distance-matrix";
import { useOptimizationRequest } from "./optimization-request";
import OptimizationResult from "./optimization-result";

const description = "text-sm text-gray-600 dark:text-gray-400";
const alert = "text-sm text-error-600 dark:text-error-400";
const selectStyle =
  "min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white";
const linkStyle = "font-medium text-brand-600 underline dark:text-brand-400";
const sha256 = /^[a-f0-9]{64}$/u;

function caseHistory(data: unknown) {
  return (
    Array.isArray(data) &&
    data.every(
      (value: BenchmarkCaseSummary | null) =>
        !!value &&
        depotId.safeParse(value.id).success &&
        typeof value.scenarioName === "string" &&
        typeof value.frozenAt === "string" &&
        sha256.test(value.inputHash) &&
        Number.isInteger(value.actualOrderCount) &&
        value.actualOrderCount > 0 &&
        value.pointCount === value.actualOrderCount + 1,
    )
  );
}

function matrixHistory(data: unknown) {
  return (
    Array.isArray(data) &&
    data.every(
      (value: DistanceMatrixSummary | null) =>
        !!value &&
        depotId.safeParse(value.id).success &&
        depotId.safeParse(value.benchmarkCaseId).success &&
        typeof value.profile === "string" &&
        value.provider === "osrm" &&
        typeof value.generatedAt === "string" &&
        sha256.test(value.inputHash) &&
        sha256.test(value.matrixHash) &&
        Number.isInteger(value.pointCount) &&
        value.pointCount > 1 &&
        (value.actualProvider === undefined ||
          isMatrixProviderId(value.actualProvider)),
    )
  );
}

function useHistory<T>(base: string, accepts: (data: unknown) => boolean) {
  const [cursor, setCursor] = useState<string | null>(null);
  const url =
    cursor === null
      ? base
      : base + "?" + new URLSearchParams({ after: cursor });
  const { result, refresh } = useBenchmarkRead<{
    data: T[];
    nextCursor: string | null;
  }>(url, accepts);
  const page = result && "data" in result ? result.data : undefined;
  return {
    items: page?.data,
    next: depotId.safeParse(page?.nextCursor).success
      ? (page?.nextCursor ?? null)
      : null,
    cursor,
    setCursor,
    refresh,
    loading: !result,
  };
}

function Paging({
  cursor,
  next,
  onChange,
  disabled,
}: {
  cursor: string | null;
  next: string | null;
  onChange: (cursor: string | null) => void;
  disabled: boolean;
}) {
  if (!cursor && !next) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {cursor && (
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange(null)}
        >
          Halaman pertama
        </Button>
      )}
      {next && (
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange(next)}
        >
          Halaman berikutnya
        </Button>
      )}
    </div>
  );
}

function Hash({ title, value }: { title: string; value: string }) {
  return (
    <p className={description}>
      <span className="font-medium">{title}</span>
      <code className="mt-0.5 block break-all">{value}</code>
    </p>
  );
}

type RequestState = ReturnType<typeof useOptimizationRequest>;

function MatrixChoice({
  matrix,
  path,
  benchmark,
  request,
}: {
  matrix: DistanceMatrixSummary;
  path: string;
  benchmark: BenchmarkCaseSummary;
  request: RequestState;
}) {
  const { result, refresh } = useBenchmarkRead<{ data: StoredDistanceMatrix }>(
    path + "/" + encodeURIComponent(matrix.id),
    isStoredMatrix,
  );
  const snapshot = result && "data" in result ? result.data.data : undefined;
  const valid =
    snapshot &&
    snapshot.id === matrix.id &&
    snapshot.benchmarkCaseId === benchmark.id &&
    snapshot.inputHash === benchmark.inputHash &&
    snapshot.matrixHash === matrix.matrixHash &&
    snapshot.nodeOrder.length === benchmark.pointCount;
  return (
    <div className="space-y-3">
      {valid ? (
        <div className="space-y-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <p className={description}>
            {matrixProviderLabel(snapshot.provenance.actualProvider)} ·{" "}
            {snapshot.profile} · {snapshot.nodeOrder.length} ×{" "}
            {snapshot.nodeOrder.length} · meter · Berarah
          </p>
          <p className={description}>
            Dibuat <FrozenTime value={snapshot.provenance.generatedAt} />
          </p>
          <Hash title="Matrix hash" value={snapshot.matrixHash} />
        </div>
      ) : result ? (
        <>
          <p role="alert" className={alert}>
            Distance Matrix tidak dapat diverifikasi.
          </p>
          <Button size="sm" variant="outline" onClick={refresh}>
            Muat ulang Distance Matrix
          </Button>
        </>
      ) : (
        <p role="status" className={description}>
          Memeriksa snapshot Distance Matrix…
        </p>
      )}
      <Button
        disabled={!valid || !request.canStart}
        onClick={() => {
          if (!valid) return;
          void request.start({
            benchmarkCaseId: benchmark.id,
            distanceMatrixId: snapshot.id,
            expectedInputHash: benchmark.inputHash,
            expectedMatrixHash: snapshot.matrixHash,
          });
        }}
      >
        Run Optimization
      </Button>
    </div>
  );
}

function BenchmarkConfiguration({
  benchmark,
  request,
}: {
  benchmark: BenchmarkCaseSummary;
  request: RequestState;
}) {
  const [selectedId, setSelectedId] = useState("");
  const path =
    "/api/benchmark-cases/" +
    encodeURIComponent(benchmark.id) +
    "/distance-matrices";
  const history = useHistory<DistanceMatrixSummary>(path, matrixHistory);
  const usable = history.items?.filter(
    (item) =>
      item.benchmarkCaseId === benchmark.id &&
      item.inputHash === benchmark.inputHash &&
      item.pointCount === benchmark.pointCount,
  );
  const matrix = usable?.find((item) => item.id === selectedId);
  const empty = usable?.length === 0;
  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
        <h2 className="font-semibold text-gray-900 dark:text-white">
          Benchmark Case #{benchmark.id}
        </h2>
        <p className={description}>
          {benchmark.scenarioName} · 1 Depot · {benchmark.actualOrderCount}{" "}
          pelanggan · {benchmark.pointCount} titik
        </p>
        <Hash title="Input hash" value={benchmark.inputHash} />
      </div>
      {history.loading ? (
        <p role="status" className={description}>
          Memuat Distance Matrix…
        </p>
      ) : !usable ? (
        <>
          <p role="alert" className={alert}>
            Riwayat Distance Matrix tidak dapat dimuat.
          </p>
          <Button size="sm" variant="outline" onClick={history.refresh}>
            Muat ulang riwayat matriks
          </Button>
        </>
      ) : empty ? (
        <p className={description}>
          Belum ada Distance Matrix tersimpan yang valid untuk pilihan ini.{" "}
          <Link
            className={linkStyle}
            href={"/benchmark-cases/" + encodeURIComponent(benchmark.id)}
          >
            Buka Benchmark Case
          </Link>
        </p>
      ) : (
        <div className="space-y-1">
          <label
            htmlFor="optimization-matrix"
            className="block text-sm font-medium text-gray-900 dark:text-white"
          >
            Distance Matrix
          </label>
          <select
            id="optimization-matrix"
            className={selectStyle}
            value={matrix?.id ?? ""}
            disabled={!request.canStart}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            <option value="">Pilih Distance Matrix</option>
            {usable.map((item) => (
              <option key={item.id} value={item.id}>
                #{item.id} · {matrixProviderLabel(item.actualProvider)} ·{" "}
                {item.profile}
              </option>
            ))}
          </select>
        </div>
      )}
      <Paging
        cursor={history.cursor}
        next={history.next}
        disabled={!request.canStart}
        onChange={(cursor) => {
          setSelectedId("");
          history.setCursor(cursor);
        }}
      />
      {matrix ? (
        <MatrixChoice
          key={matrix.id}
          matrix={matrix}
          path={path}
          benchmark={benchmark}
          request={request}
        />
      ) : (
        <Button disabled>Run Optimization</Button>
      )}
    </div>
  );
}

export default function OptimizationPanel() {
  const history = useHistory<BenchmarkCaseSummary>(
    "/api/benchmark-cases",
    caseHistory,
  );
  const [selectedId, setSelectedId] = useState("");
  const benchmark = history.items?.find((item) => item.id === selectedId);
  const request = useOptimizationRequest();
  const { pending, operation, notice, result } = request;

  return (
    <div className="space-y-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className={description}>Metode</dt>
          <dd className="font-medium text-gray-900 dark:text-white">
            Hybrid Nearest Neighbor + 2-Opt
          </dd>
        </div>
        <div>
          <dt className={description}>Baseline</dt>
          <dd className="font-medium text-gray-900 dark:text-white">
            Nearest Neighbor
          </dd>
        </div>
      </dl>
      {history.loading ? (
        <p role="status" className={description}>
          Memuat Benchmark Case…
        </p>
      ) : !history.items ? (
        <>
          <p role="alert" className={alert}>
            Benchmark Case tidak dapat dimuat.
          </p>
          <Button size="sm" variant="outline" onClick={history.refresh}>
            Muat ulang Benchmark Case
          </Button>
        </>
      ) : history.items.length === 0 ? (
        <p className={description}>
          Belum ada Benchmark Case.{" "}
          <Link className={linkStyle} href="/benchmark-cases">
            Buka riwayat Benchmark Case
          </Link>
        </p>
      ) : (
        <div className="space-y-1">
          <label
            htmlFor="optimization-case"
            className="block text-sm font-medium text-gray-900 dark:text-white"
          >
            Benchmark Case
          </label>
          <select
            id="optimization-case"
            className={selectStyle}
            value={benchmark?.id ?? ""}
            disabled={!request.canStart}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            <option value="">Pilih Benchmark Case</option>
            {history.items.map((item) => (
              <option key={item.id} value={item.id}>
                #{item.id} · {item.scenarioName}
              </option>
            ))}
          </select>
        </div>
      )}
      <Paging
        cursor={history.cursor}
        next={history.next}
        disabled={!request.canStart}
        onChange={(cursor) => {
          setSelectedId("");
          history.setCursor(cursor);
        }}
      />
      {benchmark ? (
        <BenchmarkConfiguration
          key={benchmark.id}
          benchmark={benchmark}
          request={request}
        />
      ) : (
        <Button disabled>Run Optimization</Button>
      )}
      {request.blockedStorage && (
        <p role="alert" className={alert}>
          Sesi browser tidak dapat memeriksa UUID tersimpan. Optimasi
          dinonaktifkan.
        </p>
      )}
      {notice && (
        <p role="alert" className={alert}>
          {notice}
        </p>
      )}
      {operation && (
        <p role="status" className={description}>
          {operation === "run"
            ? "Optimasi sedang diproses…"
            : "Membaca hasil tersimpan…"}
        </p>
      )}
      {pending?.stage === "ready" && !operation && (
        <div className="space-y-2">
          <p className={description}>
            Eksperimen #{pending.experimentId} terverifikasi dan siap
            dijalankan.
          </p>
          <Button onClick={() => void request.resume()}>
            Lanjutkan optimasi
          </Button>
        </div>
      )}
      {pending && pending.stage !== "ready" && (
        <div className="space-y-2">
          {!operation && pending.stage !== "saved" && (
            <>
              <p className={description}>
                Pemulihan tersedia untuk Benchmark Case #
                {pending.benchmarkCaseId}. Pemeriksaan hanya membaca hasil yang
                sudah tersimpan.
              </p>
              <p className={description}>
                UUID permintaan{" "}
                <code className="break-all">
                  {pending.stage === "create"
                    ? pending.requestId
                    : pending.attemptId}
                </code>
              </p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!!operation}
              onClick={() => void request.readback()}
            >
              {pending.stage === "saved"
                ? "Baca ulang hasil"
                : "Periksa hasil tersimpan"}
            </Button>
            {pending.stage === "saved" && (
              <Button
                size="sm"
                variant="outline"
                disabled={!!operation}
                onClick={request.clearResult}
              >
                Siapkan optimasi baru
              </Button>
            )}
          </div>
        </div>
      )}
      {result && <OptimizationResult result={result} />}
    </div>
  );
}
