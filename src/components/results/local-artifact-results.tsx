"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import ComponentCard from "@/components/common/ComponentCard";
import { analyzeLocalArtifact, type LocalArtifactResults as Results } from "@/application/optimization/local-artifact-results";
import { formatFormalMetric } from "@/lib/format-formal-metric";
import { FormalArtifactError, formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";

type Dataset = Results["datasets"][number];
type MetricKey = keyof Dataset["metrics"];
type AttemptCounts = Dataset["measured"];
type Unit = "m" | "%" | "ms";
type LoadState = "idle" | "loading" | "invalid" | "limit" | "unavailable";
const headings: { key: MetricKey; label: string; unit: Unit }[] = [
  { key: "baselineDistanceM", label: "NN (m)", unit: "m" },
  { key: "hybridDistanceM", label: "Hybrid (m)", unit: "m" },
  { key: "distanceSavedM", label: "Hemat (m)", unit: "m" },
  { key: "improvementPercentage", label: "Perbaikan (%)", unit: "%" },
  { key: "elapsedMs", label: "Runtime (ms)", unit: "ms" },
];
const batchStatuses = { complete: "Lengkap", partial: "Parsial", interrupted: "Terinterupsi" };
const readableErrors = {
  invalid: "File JSONL tidak valid atau versinya belum didukung.",
  limit: "File melebihi batas ukuran atau struktur yang diizinkan.",
  unavailable: "File lokal tidak dapat dibaca. Pilih kembali file.",
};
const muted = "text-sm text-gray-600 dark:text-gray-400";
const cell = "px-3 py-2.5 align-top";
const rowBorder = "border-b border-gray-100 dark:border-gray-800";
const table = "w-full text-left text-sm tabular-nums";
const scrollTable = "overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const panel = "space-y-3";
const roleLabel = { evaluation: "Evaluasi", pilot: "Pilot" };
const auditPageSize = 25;

function valueWithUnit(value: number, unit: Unit) {
  return formatFormalMetric(value, unit) + (unit === "%" ? "%" : " " + unit);
}

function booleanLabel(value: boolean | null | undefined) {
  return value == null ? "—" : value ? "Ya" : "Tidak";
}

function AttemptCoverage({ counts }: { counts: AttemptCounts }) {
  return (
    <>
      <span className="block">{counts.actual}/{counts.planned} aktual</span>
      <span className="block text-xs text-gray-600 dark:text-gray-400">
        {counts.succeeded} berhasil · {counts.failed} gagal · {counts.incomplete} belum lengkap
      </span>
      {counts.incomplete > 0 && <span className="block text-xs text-gray-600 dark:text-gray-400">
        {counts.interrupted} terinterupsi · {counts.unknown} tidak diketahui · {counts.unexecuted} belum berjalan
      </span>}
    </>
  );
}

function MetricHeaders() {
  return headings.map(({ key, label }) => <th key={key} scope="col" className={cell}>{label}</th>);
}

function DatasetTable({ datasets }: { datasets: Results["datasets"] }) {
  return (
    <div className={scrollTable} role="region" aria-label="Tabel dataset" tabIndex={0}>
      <table className={table}>
        <caption className="sr-only">Metrik per dataset</caption>
        <thead><tr className={rowBorder}>
          <th scope="col" className={cell}>Dataset</th>
          <th scope="col" className={cell}>Order</th>
          <th scope="col" className={cell}>Warm-up</th>
          <th scope="col" className={cell}>Terukur</th>
          <MetricHeaders />
        </tr></thead>
        <tbody>{datasets.map(({ dataset, warmup, measured, metrics, verifiedMeasuredRoutes }) => (
          <tr key={dataset.datasetId} className={rowBorder}>
            <th scope="row" className={cell} aria-label={dataset.datasetId + " · " + roleLabel[dataset.role]}>
              {dataset.datasetId}
              <span className="block text-xs font-normal text-gray-600 dark:text-gray-400">{roleLabel[dataset.role]}</span>
            </th>
            <td className={cell}>{dataset.actualOrderCount}</td>
            <td className={cell}><AttemptCoverage counts={warmup} /></td>
            <td className={cell}>
              <AttemptCoverage counts={measured} />
              <span className="block text-xs text-gray-600 dark:text-gray-400">{verifiedMeasuredRoutes} rute memenuhi validasi bentuk</span>
            </td>
            {headings.map(({ key, unit }) => (
              <td className={cell} key={key}>
                {formatFormalMetric(metrics[key].mean, unit)}
                <span className="block text-xs text-gray-600 dark:text-gray-400">n={metrics[key].sampleCount}</span>
              </td>
            ))}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function SizeSummary({ summary }: { summary: Results["evaluation"] }) {
  if (summary.kind === "empty") return <p className={muted}>Artefak ini hanya memuat dataset berperan Pilot.</p>;
  if (summary.kind === "duplicate") {
    return <p role="status" className={muted}>
      Ringkasan per ukuran tidak tersedia karena identitas sumber berulang
      {summary.duplicate === "matrix-hash" ? " (hash matriks sama)." : " (ID Order tumpang tindih)."}
    </p>;
  }

  return (
    <div className={scrollTable} role="region" aria-label="Tabel evaluasi per ukuran" tabIndex={0}>
      <table className={table}>
        <caption className="sr-only">Ringkasan evaluasi per ukuran Order</caption>
        <thead><tr className={rowBorder}>
          <th scope="col" className={cell}>Order</th>
          <th scope="col" className={cell}>Dataset</th>
          <th scope="col" className={cell}>Terukur berhasil</th>
          <MetricHeaders />
        </tr></thead>
        <tbody>{summary.groups.map(({ orderCount, datasetCount, measuredSuccessCount, metrics }) => (
          <tr key={orderCount} className={rowBorder}>
            <th scope="row" className={cell}>{orderCount}</th>
            <td className={cell}>{datasetCount}</td>
            <td className={cell}>{measuredSuccessCount}</td>
            {headings.map(({ key, unit }) => (
              <td className={cell} key={key}>
                {formatFormalMetric(metrics[key].mean, unit)}
                <span className="block text-xs text-gray-600 dark:text-gray-400">
                  {metrics[key].sampleCount} dataset · {metrics[key].attemptCount} nilai
                </span>
              </td>
            ))}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

const series = {
  baselineDistanceM: { label: "NN", color: "bg-blue-600 dark:bg-blue-400" },
  hybridDistanceM: { label: "Hybrid", color: "bg-emerald-700 dark:bg-emerald-400" },
  improvementPercentage: { label: "Perbaikan", color: "bg-emerald-700 dark:bg-emerald-400" },
  elapsedMs: { label: "Runtime", color: "bg-violet-600 dark:bg-violet-400" },
};
type ChartMetric = keyof typeof series;

function DatasetChart({ title, unit, metrics, datasets }: {
  title: string;
  unit: Unit;
  metrics: readonly ChartMetric[];
  datasets: Results["datasets"];
}) {
  const heading = useId();
  const rows = datasets.flatMap(({ dataset, metrics: values }) => {
    const available = metrics.flatMap((key) => {
      const value = values[key].mean;
      return value === null ? [] : [{ ...series[key], value }];
    });
    return available.length ? [{ dataset, available }] : [];
  });
  if (!rows.length) return null;
  const maximum = Math.max(...rows.flatMap(({ available }) => available.map(({ value }) => value))) || 1;

  return (
    <figure aria-labelledby={heading} className="min-w-0 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
      <figcaption id={heading} className="mb-4 text-sm font-semibold">{title}</figcaption>
      <ul className="space-y-3" aria-hidden="true">
        {rows.map(({ dataset, available }) => (
          <li key={dataset.datasetId} className="grid gap-1 sm:grid-cols-[minmax(4rem,7rem)_1fr] sm:gap-3">
            <span className="break-all text-xs font-medium">{dataset.datasetId}</span>
            <div className="space-y-1">
              {available.map(({ label, color, value }) => (
                <div key={label} className="grid grid-cols-[3.25rem_1fr_minmax(4rem,auto)] items-center gap-2 text-xs tabular-nums">
                  <span>{label}</span>
                  <span className="h-2.5 overflow-hidden rounded-sm bg-gray-100 dark:bg-gray-800">
                    <span className={color + " block h-full"} style={{ width: (value / maximum) * 100 + "%" }} />
                  </span>
                  <span className="text-right">{valueWithUnit(value, unit)}</span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className="sr-only">Angka dan jumlah sampel tersedia di tabel Metrik per dataset.</p>
    </figure>
  );
}

function FailedAttempts({ attempts }: { attempts: Results["failedAttempts"] }) {
  const [page, setPage] = useState(0);
  if (!attempts.length) return null;
  const pageCount = Math.ceil(attempts.length / auditPageSize);
  return (
    <details className="space-y-3">
      <summary className="cursor-pointer text-sm font-medium">Audit percobaan gagal ({attempts.length})</summary>
      <div className={scrollTable} role="region" aria-label="Tabel percobaan gagal" tabIndex={0}>
        <table className={table}>
          <caption className="sr-only">Audit percobaan gagal</caption>
          <thead><tr className={rowBorder}>
            <th scope="col" className={cell}>Dataset / slot</th>
            <th scope="col" className={cell}>Peran</th>
            <th scope="col" className={cell}>Alasan</th>
            <MetricHeaders />
            <th scope="col" className={cell}>Rute valid</th>
          </tr></thead>
          <tbody>{attempts.slice(page * auditPageSize, (page + 1) * auditPageSize).map((attempt) => (
            <tr key={attempt.runOrdinal} className={rowBorder}>
              <th scope="row" className={cell}>{attempt.datasetId} / {attempt.runOrdinal}</th>
              <td className={cell}>{attempt.runRole === "warm-up" ? "Warm-up" : "Terukur"}</td>
              <td className={cell}>{attempt.reason ?? "—"}</td>
              <td className={cell}>{formatFormalMetric(attempt.baselineM, "m")}</td>
              <td className={cell}>{formatFormalMetric(attempt.hybridM, "m")}</td>
              <td className={cell}>{formatFormalMetric(attempt.distanceSavedM, "m")}</td>
              <td className={cell}>{formatFormalMetric(attempt.improvementPercentage, "%")}</td>
              <td className={cell}>{formatFormalMetric(attempt.elapsedMs, "ms")}</td>
              <td className={cell}>{booleanLabel(attempt.routeValid)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {pageCount > 1 && <div className="flex items-center gap-3 text-sm">
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}
          className="min-h-11 rounded-lg border border-gray-300 px-3 disabled:opacity-50 dark:border-gray-700">Sebelumnya</button>
        <span aria-live="polite">Halaman {page + 1} dari {pageCount}</span>
        <button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}
          className="min-h-11 rounded-lg border border-gray-300 px-3 disabled:opacity-50 dark:border-gray-700">Berikutnya</button>
      </div>}
    </details>
  );
}

function Sources({ datasets }: { datasets: Results["datasets"] }) {
  return (
    <details className="space-y-3">
      <summary className="cursor-pointer text-sm font-medium">Referensi sumber dan provenance</summary>
      <ul className="grid gap-3 text-sm sm:grid-cols-2">
        {datasets.map(({ dataset }) => {
          const { proof } = dataset;
          return <li key={dataset.datasetId} className="space-y-1 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
            <p className="font-medium">{dataset.datasetId} · Case {dataset.benchmarkCaseId} · Matriks {dataset.distanceMatrixId}</p>
            <p className="break-all">Hash input <code>{dataset.inputHash}</code></p>
            <p className="break-all">Hash matriks <code>{dataset.matrixHash}</code></p>
            <p>{proof.source.benchmarkInputVersion} · freeze {proof.source.frozenAt}</p>
            <p>{proof.version} · dibuat {proof.provenance.generatedAt} · {proof.provenance.generationMode}</p>
            <p className="break-all">Data {proof.provenance.dataVersion ?? "—"} · perangkat lunak {proof.provenance.softwareVersion ?? "—"}
              {" · ekstrak "}{proof.provenance.networkExtract ?? "—"}</p>
            <p className="break-all">Revisi provider {proof.provenance.codeRevision ?? "—"}</p>
            <p>Pasangan berarah bernilai nol {proof.zeroPairs.length}</p>
          </li>;
        })}
      </ul>
    </details>
  );
}

function ResultsView({ data }: { data: Results }) {
  const { identity, counts, provider } = data;
  const { options } = provider;
  const warmup = data.byRole.evaluation["warm-up"].actual + data.byRole.pilot["warm-up"].actual;
  const measured = data.byRole.evaluation.measured.actual + data.byRole.pilot.measured.actual;
  return (
    <div className="space-y-6">
      <ComponentCard title="Ringkasan artefak">
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className={muted}>Batch</dt><dd className="break-all font-medium">{identity.batchId}</dd></div>
          <div><dt className={muted}>Eksekusi</dt><dd className="break-all font-mono">{identity.environmentRef}</dd></div>
          <div><dt className={muted}>Status</dt><dd className="font-medium">{batchStatuses[data.status]}</dd></div>
          <div><dt className={muted}>Bukti awal</dt><dd className="font-medium">{data.evidence}</dd></div>
        </dl>
        <div className="space-y-1 text-sm">
          <p>{counts.actual}/{counts.planned} slot aktual · {warmup} warm-up · {measured} terukur</p>
          <p>{counts.succeeded} berhasil · {counts.failed} gagal · {counts.incomplete} belum lengkap</p>
          {data.status !== "complete" && <p role="status">Artefak belum lengkap. Ringkasan memakai percobaan berhasil yang tersedia.</p>}
          {data.tailBytes > 0 && <p>{data.tailBytes} byte record terakhir masih terpotong.</p>}
        </div>
        <div className={panel}>
          <p className={muted}>Struktur artefak telah diperiksa di browser. Sumber beku dan biaya rute belum dicocokkan dengan basis data.</p>
          <p className={muted}>{data.algorithmVersion} · {provider.id} / {provider.profile} · {options.annotations} · radius {options.snapRadiusM} m
            {" · generate hints "}{booleanLabel(options.generateHints)}</p>
          <p className={muted}>
            {data.timer.source === "performance.now"
              ? "Runtime memakai performance.now untuk mengukur pipeline Hybrid dalam milidetik, terpisah dari durasi pengiriman dan waktu NN."
              : "Runtime menampilkan milidetik yang dilaporkan artefak dengan timer injeksi."}
          </p>
          <p className={muted}>Atribusi matriks {provider.id === "just-routing" ? "JustRouting" : "OSRMPlus"} · © OpenStreetMap contributors (ODbL).</p>
          {data.git && <p className={muted}>Perubahan Git lokal tercatat {booleanLabel(data.git.dirty)}</p>}
          <Sources datasets={data.datasets} />
        </div>
      </ComponentCard>

      <ComponentCard title="Hasil per dataset" desc="Rerata aritmetika memakai nilai yang tersedia dari percobaan terukur yang berhasil.">
        <DatasetTable datasets={data.datasets} />
        <p className={muted}>n menunjukkan jumlah nilai per metrik. Jika jarak NN nol, persentase perbaikan tidak tersedia.</p>
        <DatasetChart title="Jarak NN dan Hybrid" unit="m" metrics={["baselineDistanceM", "hybridDistanceM"]} datasets={data.datasets} />
        <div className="grid gap-4 lg:grid-cols-2">
          <DatasetChart title="Perbaikan jarak" unit="%" metrics={["improvementPercentage"]} datasets={data.datasets} />
          <DatasetChart title="Runtime Hybrid" unit="ms" metrics={["elapsedMs"]} datasets={data.datasets} />
        </div>
        <FailedAttempts attempts={data.failedAttempts} />
      </ComponentCard>

      <ComponentCard title="Evaluasi per ukuran Order">
        <p className={muted}>
          Setiap dataset berperan Evaluasi yang menyumbang nilai memiliki bobot sama. Peran mengikuti deklarasi artefak.
          Ringkasan bersifat deskriptif. Independensi antar dataset dan persetujuan akademik memerlukan penilaian tersendiri.
        </p>
        <SizeSummary summary={data.evaluation} />
      </ComponentCard>
    </div>
  );
}

export default function LocalArtifactResults() {
  const fileId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<{ generation: number; data: Results } | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const generation = useRef(0);
  useEffect(() => {
    const activeGeneration = generation;
    return () => { activeGeneration.current++; };
  }, []);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || loadState === "loading") return;
    setResults(null);
    if (file.size > formalArtifactLimits.bytes) {
      setLoadState("limit");
      return;
    }
    const current = ++generation.current;
    setLoadState("loading");
    try {
      const bytes = await file.arrayBuffer();
      if (current !== generation.current) return;
      setResults({ generation: current, data: analyzeLocalArtifact(new Uint8Array(bytes)) });
      setLoadState("idle");
    } catch (error) {
      if (current !== generation.current) return;
      setLoadState(error instanceof FormalArtifactError
        ? error.code === "ARTIFACT_LIMIT" ? "limit" : "invalid"
        : "unavailable");
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={validate} className={panel}>
        <p className={muted}>Pilih satu file JSONL eksperimen formal hingga 12 MiB. Analisis berlangsung di browser tanpa unggahan atau penyimpanan.</p>
        <label className="block text-sm font-medium" htmlFor={fileId}>File JSONL</label>
        <div className="flex flex-wrap items-center gap-3">
          <input id={fileId} type="file" accept=".jsonl,.ndjson" className="min-h-11 max-w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
            onChange={(event) => {
              generation.current++;
              setFile(event.target.files?.[0] ?? null);
              setResults(null);
              setLoadState("idle");
            }} />
          <button type="submit" disabled={!file || loadState === "loading"}
            className="min-h-11 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50">
            Validasi dan analisis
          </button>
        </div>
        <p role="status" className={loadState === "loading" ? muted : "sr-only"}>
          {loadState === "loading" ? "Memeriksa file…" : results ? "Analisis artefak siap." : ""}
        </p>
        {loadState !== "idle" && loadState !== "loading" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{readableErrors[loadState]}</p>}
      </form>
      {results && <ResultsView key={results.generation} data={results.data} />}
    </div>
  );
}
