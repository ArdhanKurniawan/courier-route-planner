"use client";

import Link from "next/link";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button/Button";
import type { BenchmarkInputSnapshot } from "@/domain/benchmark-input";
import {
  freezeRequest,
  type FreezeRequest,
} from "@/lib/validation/benchmark-case";
import { depotId } from "@/lib/validation/depot";
import {
  BenchmarkResponseError,
  fetchBenchmark,
  isSnapshot,
  useBenchmarkRead,
} from "./benchmark-client";
import BenchmarkSnapshot from "./benchmark-snapshot";

const storageEvent = "crp:pending-freeze-changed";
const pendingMessage =
  "Hasil penyimpanan belum dapat dipastikan. Pilih Periksa Hasil Penyimpanan sebelum mencoba lagi.";
const rejectionMessages: Readonly<Record<string, string>> = {
  SOURCE_CHANGED:
    "Data Scenario telah berubah. Muat ulang pratinjau dan periksa kembali sebelum menyimpan.",
  SOURCE_INCOMPLETE:
    "Data Scenario belum terbaca lengkap. Muat ulang pratinjau.",
  SOURCE_INVALID:
    "Scenario belum memenuhi syarat. Periksa gudang dan pastikan ada minimal satu pesanan.",
  DUMMY_OPERATION_PENDING:
    "Selesaikan operasi Dummy Generator yang masih aktif.",
  FREEZE_REQUEST_CONFLICT:
    "Permintaan ini sudah digunakan. Periksa riwayat Benchmark Case.",
  NOT_FOUND: "Scenario tidak ditemukan.",
  INVALID_INPUT: "Permintaan penyimpanan tidak valid.",
  UNAUTHORIZED: "Sesi berakhir. Silakan login kembali.",
  FORBIDDEN: "Anda tidak memiliki akses untuk menyimpan salinan.",
};

function listenPending(listener: () => void) {
  window.addEventListener(storageEvent, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(storageEvent, listener);
    window.removeEventListener("storage", listener);
  };
}

function parsePending(raw: string | null | undefined, scenarioId: string) {
  if (!raw) return null;
  try {
    const parsed = freezeRequest.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.scenarioId === scenarioId
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}

function confirmedCaseId(
  snapshot: BenchmarkInputSnapshot | null,
  request: FreezeRequest,
) {
  const id = depotId.safeParse(snapshot?.provenance?.benchmarkCaseId);
  if (
    !id.success ||
    snapshot?.scenario?.id !== request.scenarioId ||
    snapshot.inputHash !== request.expectedInputHash ||
    !snapshot.provenance.frozenAt
  )
    throw new Error("Unexpected freeze receipt.");
  return id.data;
}

export default function FreezePanel({ scenarioId }: { scenarioId: string }) {
  const router = useRouter();
  const key = "crp:pending-freeze:" + scenarioId;
  const readPending = useCallback(() => {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return "";
    }
  }, [key]);
  const raw = useSyncExternalStore(listenPending, readPending, () => undefined);
  const pending = parsePending(raw, scenarioId);
  const setPending = (request: FreezeRequest | null) => {
    if (request) window.sessionStorage.setItem(key, JSON.stringify(request));
    else window.sessionStorage.removeItem(key);
    window.dispatchEvent(new Event(storageEvent));
  };

  const preview = useBenchmarkRead<{ data: BenchmarkInputSnapshot }>(
    "/api/scenarios/" + encodeURIComponent(scenarioId) + "/freeze-preview",
    isSnapshot,
  );
  const snapshot =
    preview.result && "data" in preview.result
      ? preview.result.data.data
      : undefined;
  const lock = useRef(false);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [operation, setOperation] = useState<"freeze" | "recover" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requiresPreview, setRequiresPreview] = useState(false);
  const [academicReviewHash, setAcademicReviewHash] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function finish(
    receipt: BenchmarkInputSnapshot | null,
    request: FreezeRequest,
  ) {
    const id = confirmedCaseId(receipt, request);
    // Preserve the request if a new page instance needs to recover the receipt.
    if (!mounted.current) return;
    setPending(null);
    setSaved(id);
  }

  async function confirmFreeze() {
    if (
      !snapshot ||
      lock.current ||
      readPending() !== null ||
      requiresPreview ||
      saved
    )
      return;
    if (
      !window.confirm(
        `Simpan salinan untuk Scenario “${snapshot.scenario.name}”? Salinan yang sudah tersimpan tidak dapat diubah.`,
      )
    )
      return;
    lock.current = true;
    setOperation("freeze");
    setError(null);
    try {
      let request: FreezeRequest;
      try {
        request = freezeRequest.parse({
          scenarioId,
          requestId: crypto.randomUUID(),
          expectedInputHash: snapshot.inputHash,
          ...(academicReviewHash === snapshot.inputHash ? { confirmAcademicBasemap: true } : {}),
        });
        setPending(request);
      } catch {
        setError(
          "Data pemulihan tidak dapat disimpan. Permintaan belum dikirim.",
        );
        return;
      }
      try {
        const { data } = await fetchBenchmark<{ data: BenchmarkInputSnapshot }>(
          "/api/benchmark-cases",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(request),
          },
        );
        finish(data, request);
      } catch (failure) {
        if (!mounted.current) return;
        if (failure instanceof BenchmarkResponseError && failure.status === 401)
          router.replace("/login");
        const code =
          failure instanceof BenchmarkResponseError ? failure.code : undefined;
        if (
          failure instanceof BenchmarkResponseError &&
          failure.status >= 400 &&
          failure.status < 500 &&
          code &&
          Object.hasOwn(rejectionMessages, code)
        ) {
          setPending(null);
          setRequiresPreview(true);
          setError(rejectionMessages[code]);
        } else {
          setError(pendingMessage);
        }
      }
    } catch {
      setError(pendingMessage);
    } finally {
      setOperation(null);
      lock.current = false;
    }
  }

  async function recoverFreeze() {
    const request = parsePending(readPending(), scenarioId);
    if (!request || lock.current) return;
    lock.current = true;
    setOperation("recover");
    setError(null);
    try {
      const query = new URLSearchParams({
        scenarioId: request.scenarioId,
        expectedInputHash: request.expectedInputHash,
      });
      const { data } = await fetchBenchmark<{
        data: BenchmarkInputSnapshot | null;
      }>(`/api/benchmark-cases/recovery/${request.requestId}?${query}`);
      if (data === null)
        setError(
          "Hasil belum ditemukan. Ini belum berarti penyimpanan gagal. Periksa hasil kembali.",
        );
      else finish(data, request);
    } catch (failure) {
      if (!mounted.current) return;
      if (failure instanceof BenchmarkResponseError && failure.status === 401)
        router.replace("/login");
      setError(
        "Hasil belum dapat diverifikasi. Data pemulihan tetap tersimpan.",
      );
    } finally {
      setOperation(null);
      lock.current = false;
    }
  }

  const previewError =
    preview.result && "error" in preview.result ? preview.result.error : null;
  return (
    <div className="space-y-6 text-gray-800 dark:text-gray-100">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Menyimpan salinan (Freeze) membuat acuan tetap untuk perhitungan rute.
        Anda tetap dapat mengubah Scenario tanpa mengubah salinan di menu
        Benchmark Cases.
      </p>
      {!preview.result && <p role="status">Memuat pratinjau…</p>}
      {Boolean(previewError) && !error && (
        <p role="alert" className="text-error-700 dark:text-error-300">
          {previewError instanceof BenchmarkResponseError &&
          previewError.code &&
          Object.hasOwn(rejectionMessages, previewError.code)
            ? rejectionMessages[previewError.code]
            : "Pratinjau belum dapat dimuat. Silakan muat ulang."}
        </p>
      )}
      {snapshot && <BenchmarkSnapshot preview snapshot={snapshot} />}
      {snapshot && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={academicReviewHash === snapshot.inputHash}
            disabled={!!operation || !!pending || !!saved || requiresPreview}
            onChange={(event) => setAcademicReviewHash(event.target.checked ? snapshot.inputHash : null)} />
          Saya telah memeriksa depot dan seluruh tujuan. Data ini hanya
          memakai titik akademik non-sensitif. Peta jalan dapat dimuat otomatis
          jika seluruh titik cocok dengan sumber dan area yang telah ditinjau.
        </label>
      )}
      {raw !== undefined && raw !== null && !pending && (
        <p role="alert">
          Data pemulihan tidak dapat dibaca. Penyimpanan belum dapat dimulai.
        </p>
      )}
      {pending && (
        <p role="status" className="text-sm text-gray-700 dark:text-gray-300">
          Ada permintaan yang belum terkonfirmasi. Pilih Periksa Hasil
          Penyimpanan.
        </p>
      )}
      {error && (
        <p role="alert" className="text-error-700 dark:text-error-300">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-success-700 dark:text-success-400">
          Salinan berhasil disimpan.{" "}
          <Link
            className="font-medium underline"
            href={"/benchmark-cases/" + saved}
          >
            Lihat Benchmark Case
          </Link>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="outline"
          disabled={!preview.result || !!operation}
          onClick={() => {
            setAcademicReviewHash(null);
            setRequiresPreview(false);
            setError(null);
            preview.refresh();
          }}
        >
          Muat Ulang Pratinjau
        </Button>
        {snapshot && (
          <Button
            size="sm"
            className="enabled:bg-brand-600 enabled:hover:bg-brand-700"
            disabled={raw !== null || requiresPreview || !!saved || !!operation}
            onClick={() => void confirmFreeze()}
          >
            {operation === "freeze" ? "Menyimpan salinan…" : "Simpan Salinan"}
          </Button>
        )}
        {pending && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!operation}
            onClick={() => void recoverFreeze()}
          >
            {operation === "recover"
              ? "Memeriksa hasil…"
              : "Periksa Hasil Penyimpanan"}
          </Button>
        )}
        <Link
          className="text-sm font-medium text-brand-600 underline dark:text-brand-400"
          href="/benchmark-cases"
        >
          Riwayat Benchmark Case
        </Link>
      </div>
    </div>
  );
}
