"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import ComponentCard from "@/components/common/ComponentCard";
import { FormalArtifactError, formalArtifactLimits, parseFormalBenchmarkArtifact, type FormalHistory } from "@/lib/validation/formal-benchmark-artifact";

const statusLabels = {
  complete: "Lengkap",
  partial: "Parsial",
  interrupted: "Terinterupsi",
  succeeded: "Berhasil",
  failed: "Gagal",
  incomplete: "Terinterupsi",
  unknown: "Hasil belum diketahui",
  unexecuted: "Belum tercatat dimulai",
};
const roles = { pilot: "Pilot", evaluation: "Evaluasi", "warm-up": "Warm-up", measured: "Terukur" };
const display = (value: number | null | undefined) => value == null ? "—" : String(value);
const pageSize = 25;
const formControl = "min-h-11 rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900";
const cell = "px-3 py-2 text-left";
const executionKey = ({ identity }: FormalHistory) => `${identity.batchId}:${identity.environmentRef}`;

function ExperimentDetail({ entry, preview }: { entry: FormalHistory; preview?: boolean }) {
  const [datasetId, setDatasetId] = useState(entry.plan.datasets[0].datasetId);
  const [page, setPage] = useState(0);
  const attempts = entry.attempts.filter((attempt) => attempt.datasetId === datasetId);
  const { environment } = entry;

  return (
    <ComponentCard title={preview ? "Preview lokal · Validasi awal" : "Detail batch tersimpan"}>
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div><dt className="text-sm text-gray-600 dark:text-gray-400">Batch</dt><dd className="break-all font-medium">{entry.identity.batchId}</dd></div>
        <div><dt className="text-sm text-gray-600 dark:text-gray-400">Eksekusi</dt><dd className="break-all font-mono text-sm">{entry.identity.environmentRef}</dd></div>
        <div><dt className="text-sm text-gray-600 dark:text-gray-400">Provider / profil</dt><dd>{entry.plan.provider.id} / {entry.plan.provider.profile}</dd></div>
        <div><dt className="text-sm text-gray-600 dark:text-gray-400">Dataset / status</dt><dd>{entry.plan.datasets.length} · {statusLabels[entry.status]}</dd></div>
      </dl>
      <p className="text-sm">
        {preview ? "Struktur dan urutan record telah diperiksa. Snapshot dan jarak masih menunggu verifikasi server. Preview belum disimpan." : "Snapshot dan biaya rute telah direkonsiliasi."}
      </p>
      {entry.status !== "complete" && <p className="text-sm">Ringkasan atau slot eksekusi belum lengkap. Total aktual menghitung hasil yang tercatat.</p>}
      {entry.tailBytes > 0 && <p className="text-sm">Baris terakhir terpotong ({entry.tailBytes} byte). Isinya belum memiliki outcome yang bisa dibaca.</p>}
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <caption className="sr-only">Ringkasan attempt berdasarkan peran</caption>
          <thead className="bg-gray-50 dark:bg-gray-900"><tr>{["Kelompok", "Direncanakan", "Aktual", "Berhasil", "Gagal", "Belum lengkap"].map((title) => <th className={cell} key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {(["pilot", "evaluation"] as const).flatMap((group) => (["warm-up", "measured"] as const).map((role) => {
              const counts = entry.byRole[group][role];
              return <tr key={`${group}/${role}`}><th className={cell} scope="row">{roles[group]} · {roles[role]}</th>{[counts.planned, counts.actual, counts.succeeded, counts.failed, counts.incomplete].map((count, index) => <td className={cell} key={index}>{count}</td>)}</tr>;
            }))}
            <tr className="font-semibold"><th className={cell} scope="row">Total</th>{[entry.counts.planned, entry.counts.actual, entry.counts.succeeded, entry.counts.failed, entry.counts.incomplete].map((count, index) => <td className={cell} key={index}>{count}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <details className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800">
        <summary className="cursor-pointer font-medium">Lingkungan dan timer yang dilaporkan runner</summary>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><dt className="font-medium">Sistem</dt><dd>{environment.os.platform} {environment.os.release} ({environment.os.arch})</dd></div>
          <div><dt className="font-medium">Runtime</dt><dd>{environment.runtime} {environment.nodeVersion}</dd></div>
          <div><dt className="font-medium">CPU / RAM</dt><dd>{environment.cpuModels.join(", ") || "Tidak tersedia"} · {display(environment.logicalCpuCount)} CPU logis · {environment.ramBytes.toLocaleString("id-ID")} byte</dd></div>
          <div><dt className="font-medium">Timer</dt><dd>{environment.timer.source} · {environment.timer.unit} · {environment.timer.monotonic ? "monotonik" : "sifat monotonik tidak diketahui"} · resolusi efektif tidak tercatat</dd></div>
          <div><dt className="font-medium">Git</dt><dd className="break-all">{environment.git ? `${environment.git.commit} (${environment.git.dirty ? "ada perubahan" : "bersih"})` : "Tidak tersedia"}</dd></div>
          <div><dt className="font-medium">Kondisi mesin</dt><dd className="break-words">{entry.plan.machineConditions ?? "Tidak dilaporkan"}</dd></div>
        </dl>
      </details>
      <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
        Dataset
        <select className={formControl} value={datasetId} onChange={(event) => { setDatasetId(event.target.value); setPage(0); }}>
          {entry.plan.datasets.map((dataset) => <option key={dataset.datasetId} value={dataset.datasetId}>{dataset.datasetId} · {roles[dataset.role]}</option>)}
        </select>
      </label>
      {!attempts.some(({ result }) => result !== null) && <p className="text-sm">Belum ada metrik rute yang tercatat untuk dataset ini.</p>}
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <caption className="sr-only">Rincian attempt dataset terpilih</caption>
          <thead className="bg-gray-50 dark:bg-gray-900"><tr>{["Urutan", "Peran", "Status", "NN (m)", "Hybrid (m)", "Hemat (m)", "Perbaikan (%)", "Waktu (ms)", "Alasan"].map((title) => <th className={cell} key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {attempts.slice(page * pageSize, (page + 1) * pageSize).map((attempt) => (
              <tr key={attempt.runOrdinal}>
                <th scope="row" className={cell}>{attempt.runOrdinal}</th><td className={cell}>{roles[attempt.runRole]}</td>
                <td className={cell}>{statusLabels[attempt.status]}</td>
                <td className={cell}>{display(attempt.result?.baseline.totalDistanceM)}</td><td className={cell}>{display(attempt.result?.hybrid.totalDistanceM)}</td>
                <td className={cell}>{display(attempt.result?.distanceSavedM)}</td><td className={cell}>{display(attempt.result?.improvementPercentage)}</td>
                <td className={cell}>{display(attempt.elapsedMs)}</td><td className={cell}>{attempt.reason ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {attempts.length > pageSize && <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={formControl} disabled={page === 0} onClick={() => setPage(page - 1)}>Sebelumnya</button>
        <span>{page + 1} / {Math.ceil(attempts.length / pageSize)}</span>
        <button type="button" className={formControl} disabled={(page + 1) * pageSize >= attempts.length} onClick={() => setPage(page + 1)}>Berikutnya</button>
      </div>}
    </ComponentCard>
  );
}

export default function FormalExperimentsPanel({ history = [] }: { history?: readonly FormalHistory[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ generation: number; history: FormalHistory } | null>(null);
  const [selected, setSelected] = useState<FormalHistory | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "invalid" | "limit" | "unavailable">("idle");
  const selection = useRef(0);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || status === "loading") return;
    setPreview(null);
    if (file.size > formalArtifactLimits.bytes) { setStatus("limit"); return; }
    const current = ++selection.current;
    setStatus("loading");
    try {
      const data = await file.arrayBuffer();
      if (current !== selection.current) return;
      const { history } = parseFormalBenchmarkArtifact(new Uint8Array(data));
      setPreview({ generation: current, history });
      setStatus("idle");
    } catch (error) {
      if (current !== selection.current) return;
      setStatus(error instanceof FormalArtifactError ? error.code === "ARTIFACT_LIMIT" ? "limit" : "invalid" : "unavailable");
    }
  }

  return (
    <div className="space-y-6 text-gray-900 dark:text-gray-100">
      <p className="text-sm">Untuk percobaan <span className="font-medium">operational-demo</span>, buka <Link className="text-brand-600 underline dark:text-brand-400" href="/optimization">Run Optimization</Link>.</p>
      <ComponentCard title="Preview eksperimen formal" desc="File JSONL diperiksa di browser. Batas ukuran 12 MiB.">
        <form onSubmit={validate} className="space-y-3">
          <label className="block text-sm font-medium" htmlFor="formal-benchmark-file">File JSONL</label>
          <div className="flex flex-wrap items-center gap-3">
            <input id="formal-benchmark-file" type="file" accept=".jsonl,.ndjson" className={`${formControl} max-w-full`} onChange={(event) => {
              selection.current++;
              setFile(event.target.files?.[0] ?? null);
              setPreview(null);
              setStatus("idle");
            }} />
            <button type="submit" className={`${formControl} bg-brand-600 text-white disabled:opacity-50`} disabled={!file || status === "loading"}>Validasi file</button>
            <button type="button" className={`${formControl} opacity-50`} disabled aria-describedby="formal-persistence-status">Simpan ke histori</button>
          </div>
          <p id="formal-persistence-status" className="text-sm text-gray-600 dark:text-gray-400">Penyimpanan histori formal belum tersedia.</p>
          {status === "loading" && <p role="status" className="text-sm">Memeriksa file…</p>}
          {status === "invalid" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">File JSONL tidak valid atau versinya belum didukung.</p>}
          {status === "limit" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">File melebihi batas ukuran atau struktur yang diizinkan.</p>}
          {status === "unavailable" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">File tidak dapat dibaca. Pilih kembali file lokal.</p>}
        </form>
      </ComponentCard>
      {preview && <ExperimentDetail key={`preview-${preview.generation}`} entry={preview.history} preview />}
      <ComponentCard title="Histori formal">
        {history.length === 0 ? <p className="text-sm">Belum ada batch formal tersimpan.</p> : (
          <ul className="space-y-2">
            {history.map((entry) => <li key={executionKey(entry)}>
              <button type="button" className={`${formControl} break-all text-left`} onClick={() => setSelected(entry)}>{entry.identity.batchId} · {entry.identity.environmentRef} · {statusLabels[entry.status]}</button>
            </li>)}
          </ul>
        )}
      </ComponentCard>
      {selected && <ExperimentDetail key={executionKey(selected)} entry={selected} />}
    </div>
  );
}
