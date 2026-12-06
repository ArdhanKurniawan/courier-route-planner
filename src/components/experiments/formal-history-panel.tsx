"use client";

import { useEffect, useRef, useState } from "react";
import ComponentCard from "@/components/common/ComponentCard";
import {
  formalHistoryListLimit,
  formalHistoryListResponse,
  type FormalHistoryHeader,
} from "@/lib/validation/formal-history";

const statusLabels = { complete: "Lengkap", partial: "Parsial", interrupted: "Terinterupsi" };
const cell = "px-3 py-2 text-left";
type LoadState =
  | { status: "loading" }
  | { status: "denied" }
  | { status: "unavailable" }
  | { status: "loaded"; data: FormalHistoryHeader[] };

async function loadHistory(): Promise<LoadState> {
  try {
    const response = await fetch("/api/formal-experiments", { cache: "no-store" });
    if (response.status === 401 || response.status === 403) return { status: "denied" };
    if (!response.ok) return { status: "unavailable" };
    const { data } = formalHistoryListResponse.parse(await response.json());
    return { status: "loaded", data };
  } catch {
    return { status: "unavailable" };
  }
}

function HistoryTime({ timestamp }: { timestamp: string | null }) {
  return timestamp === null
    ? "—"
    : <time dateTime={timestamp}>{timestamp.replace("T", " ").replace("Z", " UTC")}</time>;
}

function FormalHistoryList() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const pending = useRef<Promise<LoadState> | null>(null);

  useEffect(() => {
    let active = true;
    // Strict Mode can attach the effect again during the same mount.
    pending.current ??= loadHistory();
    void pending.current.then((result) => {
      if (active) setState(result);
    });
    return () => { active = false; };
  }, []);

  if (state.status === "loading") return <p role="status" className="text-sm">Memuat riwayat formal…</p>;
  if (state.status === "denied") return <p role="alert" className="text-sm">Akses riwayat formal ditolak.</p>;
  if (state.status === "unavailable") return <p role="alert" className="text-sm">Riwayat formal belum dapat dimuat.</p>;
  if (state.data.length === 0) return <p className="text-sm">Belum ada batch formal tersimpan.</p>;

  const labels = new Map<string, number>();
  for (const { identity } of state.data) {
    labels.set(identity.batchId, (labels.get(identity.batchId) ?? 0) + 1);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-sm">
        <caption className="sr-only">Hingga {formalHistoryListLimit} batch formal tersimpan terbaru</caption>
        <thead className="bg-gray-50 dark:bg-gray-900">
          <tr>
            {["Batch", "Status", "Bukti", "Direncanakan", "Aktual", "Berhasil", "Gagal", "Belum lengkap", "Mulai", "Selesai"].map((label) => (
              <th key={label} scope="col" className={cell}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
          {state.data.map(({ identity, status, counts, startedAt, completedAt }) => (
            <tr key={`${identity.batchId}:${identity.environmentRef}`}>
              <th scope="row" className={`${cell} font-medium`}>
                {identity.batchId}
                {(labels.get(identity.batchId) ?? 0) > 1 && (
                  <span className="block font-mono text-xs font-normal text-gray-600 dark:text-gray-400">{identity.environmentRef}</span>
                )}
              </th>
              <td className={cell}>{statusLabels[status]}</td>
              <td className={cell}>Preliminary</td>
              <td className={cell}>{counts.planned}</td>
              <td className={cell}>{counts.actual}</td>
              <td className={cell}>{counts.succeeded}</td>
              <td className={cell}>{counts.failed}</td>
              <td className={cell}>{counts.incomplete}</td>
              <td className={cell}><HistoryTime timestamp={startedAt} /></td>
              <td className={cell}><HistoryTime timestamp={completedAt} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function FormalHistoryPanel({ enabled }: { enabled: boolean }) {
  return (
    <ComponentCard title="Riwayat formal" desc={`Hingga ${formalHistoryListLimit} batch tersimpan terbaru.`}>
      {enabled
        ? <FormalHistoryList />
        : <p className="text-sm">Riwayat formal hanya tersedia di Testing.</p>}
    </ComponentCard>
  );
}
