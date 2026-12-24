"use client";

import ScrollableTable from "@/components/common/scrollable-table";
import { useEffect, useId, useRef, useState } from "react";
import ComponentCard from "@/components/common/ComponentCard";
import FormalHistoryDetailPanel, { type FormalDetailState } from "./formal-history-detail-panel";
import {
  formalHistoryDetailResponse,
  formalHistoryListLimit,
  formalHistoryListResponse,
  type FormalHistoryHeader,
} from "@/lib/validation/formal-history";

const statusLabels = { complete: "Lengkap", partial: "Parsial", interrupted: "Terinterupsi" };
const cell = "px-3 py-2 text-left";
type Identity = FormalHistoryHeader["identity"];
const identityKey = ({ batchId, environmentRef }: Identity) => `${batchId}:${environmentRef}`;
const detailUnavailable = "Detail riwayat formal belum dapat dimuat.";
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

async function loadDetail(identity: Identity, signal: AbortSignal): Promise<FormalDetailState> {
  try {
    const query = new URLSearchParams(identity);
    const response = await fetch(`/api/formal-experiments/detail?${query}`, { cache: "no-store", signal });
    if (response.ok) {
      const { data } = formalHistoryDetailResponse.parse(await response.json());
      if (identityKey(data.identity) === identityKey(identity)) return { status: "loaded", data };
      return { status: "error", message: detailUnavailable };
    }
    if (response.status === 401 || response.status === 403)
      return { status: "error", message: "Akses detail riwayat formal ditolak." };
    const body = await response.json().catch(() => null) as { error?: { code?: string } } | null;
    const code = body?.error?.code;
    if (response.status === 404 && code === "NOT_FOUND")
      return { status: "error", message: "Batch formal tidak ditemukan." };
    if (response.status === 422 && code === "HISTORY_DETAIL_LIMIT")
      return { status: "error", message: "Batch melebihi batas detail web." };
    if (response.status === 503 && code === "CORRUPT_HISTORY")
      return { status: "error", message: "Integritas riwayat formal tidak dapat diverifikasi." };
    return { status: "error", message: detailUnavailable };
  } catch {
    return { status: "error", message: detailUnavailable };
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
  const [detail, setDetail] = useState<{ identity: Identity; state: FormalDetailState } | null>(null);
  const selected = useRef<{ key: string; controller: AbortController; trigger: HTMLButtonElement } | null>(null);
  const detailId = useId();

  useEffect(() => {
    let active = true;
    // Strict Mode can attach the effect again during the same mount.
    pending.current ??= loadHistory();
    void pending.current.then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
      selected.current?.controller.abort();
    };
  }, []);

  function openDetail(identity: Identity, trigger: HTMLButtonElement) {
    const key = identityKey(identity);
    if (selected.current?.key === key) return;
    selected.current?.controller.abort();
    const controller = new AbortController();
    selected.current = { key, controller, trigger };
    setDetail({ identity, state: { status: "loading" } });
    void loadDetail(identity, controller.signal).then((state) => {
      if (!controller.signal.aborted) setDetail({ identity, state });
    });
  }

  function closeDetail() {
    selected.current?.controller.abort();
    selected.current?.trigger.focus();
    selected.current = null;
    setDetail(null);
  }

  if (state.status === "loading") return <p role="status" className="text-sm">Memuat riwayat formal…</p>;
  if (state.status === "denied") return <p role="alert" className="text-sm">Akses riwayat formal ditolak.</p>;
  if (state.status === "unavailable") return <p role="alert" className="text-sm">Riwayat formal belum dapat dimuat.</p>;
  if (state.data.length === 0) return <p className="text-sm">Belum ada batch formal tersimpan.</p>;

  const labels = new Map<string, number>();
  for (const { identity } of state.data) {
    labels.set(identity.batchId, (labels.get(identity.batchId) ?? 0) + 1);
  }

  return (
    <>
      <ScrollableTable label="Riwayat eksperimen formal">
      <table className="w-full whitespace-nowrap text-sm">
        <caption className="sr-only">Hingga {formalHistoryListLimit} batch formal tersimpan terbaru</caption>
        <thead className="bg-gray-50 dark:bg-gray-900">
          <tr>
            {["Batch", "Status", "Bukti", "Direncanakan", "Aktual", "Berhasil", "Gagal", "Belum lengkap", "Mulai", "Selesai", "Detail"].map((label) => (
              <th key={label} scope="col" className={cell}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
          {state.data.map(({ identity, status, counts, startedAt, completedAt }) => (
            <tr key={identityKey(identity)}>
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
              <td className={cell}>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-gray-300 px-3 py-2 dark:border-gray-700"
                  aria-expanded={!!detail && identityKey(detail.identity) === identityKey(identity)}
                  aria-controls={detail && identityKey(detail.identity) === identityKey(identity) ? detailId : undefined}
                  onClick={(event) => openDetail(identity, event.currentTarget)}
                >
                  Lihat detail
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </ScrollableTable>
      {detail && <FormalHistoryDetailPanel
        key={identityKey(detail.identity)}
        id={detailId}
        label={detail.identity.batchId}
        state={detail.state}
        onClose={closeDetail}
      />}
    </>
  );
}

export default function FormalHistoryPanel({ enabled }: { enabled: boolean }) {
  return (
    <section id="riwayat-formal" aria-label="Riwayat formal" tabIndex={-1} className="scroll-mt-24">
      <ComponentCard title="Riwayat formal" desc={`Hingga ${formalHistoryListLimit} batch tersimpan terbaru.`}>
        {enabled ? (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Buka <strong>Lihat detail</strong> pada batch tersimpan, lalu pilih <strong>Unduh CSV attempt</strong>.
              Ekspor ini memakai data batch yang dipilih.
            </p>
            <FormalHistoryList />
          </>
        ) : <p className="text-sm">Riwayat formal tidak tersedia di lingkungan ini.</p>}
      </ComponentCard>
    </section>
  );
}
