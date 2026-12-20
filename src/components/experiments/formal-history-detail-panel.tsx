"use client";

import ScrollableTable from "@/components/common/scrollable-table";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { exportFormalAttemptsCsv } from "@/application/optimization/formal-attempt-csv";
import { summarizeFormalResults } from "@/application/optimization/formal-results-summary";
import ComponentCard from "@/components/common/ComponentCard";
import { formatFormalDistance, formatFormalMetric } from "@/lib/format-formal-metric";
import type { FormalHistoryDetail } from "@/lib/validation/formal-history";

const pageSize = 25;
const cell = "px-3 py-2 text-left";
const control = "min-h-11 rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-700 disabled:opacity-50";
const batchStatus = { complete: "Lengkap", partial: "Parsial", interrupted: "Terinterupsi" };
const attemptStatus = {
  succeeded: "Berhasil", failed: "Gagal", incomplete: "Terinterupsi",
  unknown: "Hasil belum diketahui", unexecuted: "Belum tercatat dimulai",
};
const reasons = {
  SOLVER_FAILED: "Solver gagal",
  INVALID_TIMING: "Waktu tidak valid",
  INVALID_RESULT: "Hasil tidak valid",
  DETERMINISM_MISMATCH: "Hasil tidak konsisten",
  INTERRUPTED: "Eksekusi terinterupsi",
};
const metricFields = [
  { key: "baselineDistanceM", label: "NN", unit: "m" },
  { key: "hybridDistanceM", label: "Hybrid", unit: "m" },
  { key: "distanceSavedM", label: "Hemat", unit: "m" },
  { key: "improvementPercentage", label: "Perbaikan (%)", unit: "%" },
  { key: "elapsedMs", label: "Waktu solver (ms)", unit: "ms" },
] as const;

export type FormalDetailState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; data: FormalHistoryDetail };

function AttemptTable({ attempts }: { attempts: FormalHistoryDetail["attempts"] }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(attempts.length / pageSize);
  return (
    <>
      <ScrollableTable label="Daftar percobaan formal">
        <table className="w-full whitespace-nowrap text-sm">
          <caption className="sr-only">Attempt formal</caption>
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              {["Urutan", "Dataset", "Peran", "Status", "NN (m)", "Hybrid (m)", "Hemat (m)", "Perbaikan (%)", "Waktu solver (ms)", "Rute valid", "Alasan"].map((label) =>
                <th key={label} scope="col" className={cell}>{label}</th>,
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {attempts.slice(page * pageSize, (page + 1) * pageSize).map((attempt) => (
              <tr key={attempt.runOrdinal}>
                <th scope="row" className={cell}>{attempt.runOrdinal}</th>
                <td className={cell}>{attempt.datasetId}</td>
                <td className={cell}>{attempt.runRole === "warm-up" ? "Warm-up" : "Terukur"}</td>
                <td className={cell}>{attemptStatus[attempt.status]}</td>
                <td className={cell}>{formatFormalMetric(attempt.result?.baseline.totalDistanceM, "m")}</td>
                <td className={cell}>{formatFormalMetric(attempt.result?.hybrid.totalDistanceM, "m")}</td>
                <td className={cell}>{formatFormalMetric(attempt.result?.distanceSavedM, "m")}</td>
                <td className={cell}>{formatFormalMetric(attempt.result?.improvementPercentage, "%")}</td>
                <td className={cell}>{formatFormalMetric(attempt.elapsedMs, "ms")}</td>
                <td className={cell}>{attempt.result?.routeValid ? "Ya" : "—"}</td>
                <td className={cell}>{attempt.reason ? reasons[attempt.reason] : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollableTable>
      {pages > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" className={control} disabled={page === 0} onClick={() => setPage(page - 1)}>Halaman sebelumnya</button>
          <span aria-live="polite">{page + 1} / {pages}</span>
          <button type="button" className={control} disabled={page + 1 === pages} onClick={() => setPage(page + 1)}>Halaman berikutnya</button>
        </div>
      )}
    </>
  );
}

type DatasetSummary = ReturnType<typeof summarizeFormalResults>[number];

function AttemptCounts({ label, counts }: { label: string; counts: DatasetSummary["measured"] }) {
  return (
    <div>
      <dt className="font-medium">{label}</dt>
      <dd className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
        <p>Direncanakan {counts.planned} · Aktual {counts.actual} · Berhasil {counts.succeeded} · Gagal {counts.failed}</p>
        {counts.incomplete > 0 && (
          <p>Belum lengkap {counts.incomplete} (terinterupsi {counts.interrupted}, hasil belum diketahui {counts.unknown}, belum tercatat dimulai {counts.unexecuted})</p>
        )}
      </dd>
    </div>
  );
}

function ResultsSummary({ data }: { data: FormalHistoryDetail }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h4 id={headingId} className="font-medium">Ringkasan hasil per dataset</h4>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Rata-rata aritmetika memakai attempt terukur yang berhasil. n menunjukkan jumlah nilai yang tersedia untuk setiap metrik.
        Peran dataset mengikuti artefak. Kelayakan evaluasi utama memerlukan persetujuan terpisah.
      </p>
      {summarizeFormalResults(data).map(({ dataset, warmup, measured, metrics, verifiedMeasuredRoutes }) => (
        <div key={dataset.datasetId} className="space-y-3 rounded-lg border border-gray-200 p-4 dark:border-gray-800">
          <div>
            <h5 className="break-all font-medium">{dataset.datasetId}</h5>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {dataset.role === "pilot" ? "Pilot" : "Evaluasi"} · {dataset.actualOrderCount} Order
            </p>
          </div>
          <dl className="grid gap-3 lg:grid-cols-2">
            <AttemptCounts label="Warm-up" counts={warmup} />
            <AttemptCounts label="Terukur" counts={measured} />
          </dl>
          {measured.succeeded === 0 ? (
            <p className="text-sm">Belum ada attempt terukur yang berhasil.</p>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3 xl:grid-cols-5">
                {metricFields.map(({ key, label, unit }) => (
                  <div key={key}>
                    <dt className="text-gray-600 dark:text-gray-400">{label}</dt>
                    <dd className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                      <span className="font-medium">
                        {unit === "m" ? formatFormalDistance(metrics[key].mean) : formatFormalMetric(metrics[key].mean, unit)}
                      </span>
                      <span className="text-gray-600 dark:text-gray-400">n = {metrics[key].sampleCount}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm">Rute valid terverifikasi {verifiedMeasuredRoutes} dari {measured.succeeded} attempt terukur berhasil.</p>
            </>
          )}
        </div>
      ))}
    </section>
  );
}

function AttemptCsvDownload({ data }: { data: FormalHistoryDetail }) {
  const [failed, setFailed] = useState(false);

  function download(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail > 1) return;
    setFailed(false);
    try {
      const { csv, filename } = exportFormalAttemptsCsv(data);
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      try {
        link.href = url;
        link.download = filename;
        link.hidden = true;
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
      }
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className={control}
        onClick={download}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
      >
        Unduh CSV attempt
      </button>
      {failed && <p role="alert" className="text-sm">CSV attempt belum dapat diunduh.</p>}
    </div>
  );
}

function DetailContent({ data }: { data: FormalHistoryDetail }) {
  const stats = [
    ["Status", batchStatus[data.status]], ["Bukti", data.evidence],
    ["Provider / profil", `${data.provider} / ${data.profile}`],
    ["Mulai (UTC)", data.startedAt], ["Selesai (UTC)", data.completedAt ?? "—"],
    ["Direncanakan", data.counts.planned], ["Aktual", data.counts.actual],
    ["Berhasil", data.counts.succeeded], ["Gagal", data.counts.failed],
    ["Belum lengkap", data.counts.incomplete],
  ];

  return (
    <div className="space-y-4">
      <p className="break-all font-mono text-sm">{data.identity.environmentRef}</p>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}><dt className="text-sm text-gray-600 dark:text-gray-400">{label}</dt><dd className="break-words font-medium">{value}</dd></div>
        ))}
      </dl>
      <ScrollableTable label="Sumber benchmark tersimpan">
        <table className="w-full text-sm">
          <caption className="sr-only">Sumber benchmark tersimpan</caption>
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              {["Dataset", "Peran", "Kasus / matriks", "Order aktual", "Provenance"].map((label) =>
                <th key={label} scope="col" className={cell}>{label}</th>,
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {data.datasets.map((dataset) => (
              <tr key={dataset.datasetId}>
                <th scope="row" className={`${cell} break-all`}>{dataset.datasetId}</th>
                <td className={cell}>{dataset.role === "pilot" ? "Pilot" : "Evaluasi"}</td>
                <td className={`${cell} whitespace-nowrap`}>
                  <div>Case #{dataset.benchmarkCaseId}</div><div>Matrix #{dataset.distanceMatrixId}</div>
                </td>
                <td className={cell}>{dataset.actualOrderCount}</td>
                <td className={cell}>
                  <details>
                    <summary className="cursor-pointer">Hash dan waktu matriks</summary>
                    <dl className="space-y-1 break-all text-xs">
                      <dt>Input</dt><dd className="font-mono">{dataset.inputHash}</dd>
                      <dt>Matriks</dt><dd className="font-mono">{dataset.matrixHash}</dd>
                      <dt>Dibuat (UTC)</dt><dd>{dataset.matrixGeneratedAt}</dd>
                    </dl>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollableTable>
      <ResultsSummary data={data} />
      <AttemptCsvDownload data={data} />
      <AttemptTable attempts={data.attempts} />
    </div>
  );
}

export default function FormalHistoryDetailPanel({ id, label, state, onClose }: {
  id: string;
  label: string;
  state: FormalDetailState;
  onClose(): void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeButton.current?.focus(); }, []);

  return (
    <section id={id} aria-label="Detail riwayat formal" className="mt-6">
      <ComponentCard title="Detail riwayat formal" desc={label}>
        <div className="space-y-4">
          <button ref={closeButton} type="button" className={control} onClick={onClose}>Tutup detail</button>
          {state.status === "loading" && <p role="status" className="text-sm">Memuat detail riwayat formal…</p>}
          {state.status === "error" && <p role="alert" className="text-sm">{state.message}</p>}
          {state.status === "loaded" && <DetailContent data={state.data} />}
        </div>
      </ComponentCard>
    </section>
  );
}
