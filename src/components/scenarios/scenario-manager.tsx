"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DepotDTO } from "@/lib/validation/depot";
import Badge from "@/components/ui/badge/Badge";
import { patternLabels } from "./scenario-labels";
import {
  scenarioSummary,
  type ScenarioSummary,
  type ScenarioInput,
} from "@/lib/validation/scenario";
import ScenarioForm from "./scenario-form";

const frozenTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Jakarta",
});
const columns = [
  "Nama Scenario",
  "Nama Gudang",
  "Pola Sebaran Pelanggan",
  "Target Pelanggan",
  "Salinan Tersimpan",
  "Terakhir Disimpan",
  "Tindakan",
];
const uncertainMessage =
  "Status perubahan belum pasti. Muat ulang daftar sebelum mencoba lagi.";
const fieldNames = [
  "depotId",
  "name",
  "distributionPattern",
  "customerCount",
  "radiusMinM",
  "radiusMaxM",
  "generationSeed",
];
export default function ScenarioManager() {
  const router = useRouter(),
    lock = useRef(false),
    readBusy = useRef(true);
  const [rows, setRows] = useState<ScenarioSummary[]>([]),
    [next, setNext] = useState<string | null>(null),
    [after, setAfter] = useState<string>();
  const [depots, setDepots] = useState<DepotDTO[]>([]),
    [depotNext, setDepotNext] = useState<string | null>(null),
    [depotAfter, setDepotAfter] = useState<string>();
  const [revision, setRevision] = useState(0),
    [depotRevision, setDepotRevision] = useState(0);
  const [readFailed, setReadFailed] = useState(false);
  const [loading, setLoading] = useState(true),
    [depotLoading, setDepotLoading] = useState(true),
    [depotError, setDepotError] = useState(false);
  const [pending, setPending] = useState(false),
    [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [selected, setSelected] = useState<ScenarioSummary | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error || notice) feedback.current?.focus();
  }, [error, notice]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        const response = await fetch(
          "/api/scenarios?view=summary" +
            (after ? "&after=" + encodeURIComponent(after) : ""),
          {
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!active) return;
        if (response.status === 401) {
          setRows([]);
          router.replace("/login");
          throw new Error("Expired");
        }
        if (!response.ok) throw new Error("Unavailable");
        const result = await response.json();
        if (!active) return;
        if (
          !Array.isArray(result?.data) ||
          (result.nextCursor !== null && typeof result.nextCursor !== "string")
        )
          throw new Error("Invalid list");
        setRows(scenarioSummary.array().parse(result.data));
        setReadFailed(false);
        setNext(result.nextCursor);
        // A successful read ends the previous edit snapshot, including unknown writes.
        setSelected(null);
        setFieldErrors({});
        setUncertain(false);
      } catch {
        if (active) {
          setRows([]);
          setNext(null);
          setReadFailed(true);
          setError(
            "Daftar Scenario dan informasi salinan belum dapat dimuat. Silakan muat ulang.",
          );
        }
      } finally {
        if (active) {
          readBusy.current = false;
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [after, revision, router]);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        const response = await fetch(
          "/api/depots?limit=100" +
            (depotAfter ? "&after=" + encodeURIComponent(depotAfter) : ""),
          {
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!active) return;
        if (response.status === 401) {
          router.replace("/login");
          throw new Error("Expired");
        }
        if (!response.ok) throw new Error("Unavailable");
        const result = await response.json();
        if (!active) return;
        if (
          !Array.isArray(result?.data) ||
          (result.nextCursor !== null && typeof result.nextCursor !== "string")
        )
          throw new Error("Invalid list");
        setDepots(result.data);
        setDepotNext(result.nextCursor);
        setDepotError(false);
      } catch {
        if (active) setDepotError(true);
      } finally {
        if (active) setDepotLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [depotAfter, depotRevision, router]);
  useEffect(() => {
    // Next remounts the list on navigation. Browser history can also restore a frozen page.
    function onReturn(event: PageTransitionEvent) {
      if (event.persisted && !lock.current && !uncertain) refresh(after);
    }
    window.addEventListener("pageshow", onReturn);
    return () => window.removeEventListener("pageshow", onReturn);
  }, [after, uncertain]);
  function refresh(cursor?: string) {
    readBusy.current = true;
    setLoading(true);
    setError("");
    setReadFailed(false);
    setAfter(cursor);
    setRevision((value) => value + 1);
  }
  function refreshDepots(cursor?: string) {
    setDepotLoading(true);
    setDepotAfter(cursor);
    setDepotRevision((value) => value + 1);
  }
  async function mutate(
    method: "POST" | "PUT" | "DELETE",
    id?: string,
    input?: ScenarioInput,
  ) {
    if (lock.current || readBusy.current || loading || uncertain) return false;
    lock.current = true;
    setPending(true);
    setError("");
    setNotice("");
    setFieldErrors({});
    try {
      const response = await fetch(
        "/api/scenarios" + (id ? "/" + encodeURIComponent(id) : ""),
        {
          method,
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input ?? {}),
        },
      );
      if (response.status === 401) {
        setRows([]);
        router.replace("/login");
        setError("Sesi berakhir. Silakan login kembali.");
        return false;
      }
      if (!response.ok) {
        const payload = await response.json();
        if (payload?.error?.code === "MUTATION_OUTCOME_UNKNOWN") {
          setUncertain(true);
          setError(uncertainMessage);
        } else {
          if (response.status === 400 && payload?.error?.fieldErrors) {
            const fields: Record<string, string[]> = {};
            for (const key of fieldNames)
              if (Array.isArray(payload.error.fieldErrors[key]))
                fields[key] = ["INVALID_INPUT"];
            setFieldErrors(fields);
          }
          setError(
            response.status === 409
              ? payload?.error?.code === "INVALID_DEPOT"
                ? "Pilih gudang yang tersedia dan aktif."
                : "Scenario ini masih digunakan oleh pesanan atau salinan tersimpan sehingga tidak dapat dihapus."
              : response.status === 404
                ? "Scenario tidak ditemukan. Muat ulang daftar."
                : "Perubahan belum dapat disimpan. Periksa data atau coba lagi nanti.",
          );
        }
        return false;
      }
      if (method === "DELETE") {
        if (response.status !== 204) throw new Error("Missing receipt");
      } else {
        const payload = await response.json();
        if (typeof payload?.data?.id !== "string")
          throw new Error("Missing receipt");
      }
      setSelected(null);
      setNotice(
        method === "DELETE"
          ? "Scenario berhasil dihapus."
          : method === "POST"
            ? "Scenario berhasil ditambahkan. Tambahkan pesanan melalui menu Orders."
            : "Perubahan Scenario berhasil disimpan. Salinan sebelumnya tetap menggunakan data lama.",
      );
      refresh();
      return true;
    } catch {
      setUncertain(true);
      setError(uncertainMessage);
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const action =
    "inline-flex min-h-10 items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800";
  return (
    <div className="space-y-5 text-gray-800 dark:text-gray-100">
      <div className="rounded-xl border border-brand-100 bg-brand-50 p-4 text-sm leading-6 dark:border-brand-500/30 dark:bg-brand-500/10">
        <strong>Untuk menyiapkan rute, simpan salinan terlebih dahulu.</strong>
        <p>
          Pilih Tinjau &amp; Simpan Salinan untuk memeriksa gudang dan pesanan.
          Salinan baru dibuat setelah Anda menyetujuinya.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending || loading}
          onClick={() => refresh(after)}
          className={action}
        >
          Muat ulang daftar
        </button>
      </div>
      {error && (
        <p
          ref={feedback}
          tabIndex={-1}
          role="alert"
          className="scroll-mt-24 text-sm text-error-700 dark:text-error-300"
        >
          {error}
        </p>
      )}
      {notice && !error && (
        <p
          ref={feedback}
          tabIndex={-1}
          role="status"
          className="scroll-mt-24 text-sm text-success-700 dark:text-success-300"
        >
          {notice}
        </p>
      )}
      {loading ? (
        <p role="status">Memuat scenario…</p>
      ) : readFailed ? null : rows.length === 0 ? (
        <p>Belum ada scenario.</p>
      ) : (
        <div className="@container">
          <table
            role="table"
            className="block w-full text-left text-sm @min-[55rem]:table"
          >
            <caption className="sr-only">Daftar scenario</caption>
            <thead
              role="rowgroup"
              className="sr-only @min-[55rem]:not-sr-only @min-[55rem]:table-header-group"
            >
              <tr role="row">
                {columns.map((label) => (
                  <th
                    role="columnheader"
                    key={label}
                    scope="col"
                    className="border-b border-gray-200 px-2 py-3 font-medium text-gray-600 dark:border-gray-700 dark:text-gray-300"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              role="rowgroup"
              className="grid gap-4 @min-[55rem]:table-row-group"
            >
              {rows.map((row) => (
                <tr
                  role="row"
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 p-4 @min-[32rem]:grid-cols-2 @min-[55rem]:table-row @min-[55rem]:border-x-0 @min-[55rem]:border-t-0 dark:border-gray-700"
                >
                  {[
                    <span key="name" className="font-semibold">
                      {row.name}
                      <span className="block text-xs font-normal text-gray-600 dark:text-gray-400">
                        ID {row.id}
                      </span>
                    </span>,
                    <span key="depot">
                      {row.depotName}
                      {!row.depotIsActive && (
                        <span className="block text-xs font-medium text-warning-800 dark:text-warning-300">
                          Nonaktif
                        </span>
                      )}
                    </span>,
                    patternLabels[row.distributionPattern],
                    row.customerCount,
                    <Badge
                      key="copies"
                      size="sm"
                      color={row.savedCopyCount === "0" ? "light" : "success"}
                    >
                      {row.savedCopyCount === "0" ? (
                        "Belum ada"
                      ) : (
                        <span className="text-success-800 dark:text-success-300">
                          {row.savedCopyCount} salinan
                        </span>
                      )}
                    </Badge>,
                    row.lastFrozenAt ? (
                      <time key="time" dateTime={row.lastFrozenAt}>
                        {frozenTime.format(new Date(row.lastFrozenAt))} WIB
                      </time>
                    ) : (
                      "—"
                    ),
                  ].map((value, i) => (
                    <td
                      role="cell"
                      key={columns[i]}
                      className="min-w-0 [overflow-wrap:anywhere] @min-[55rem]:px-2 @min-[55rem]:py-4"
                    >
                      <span
                        aria-hidden="true"
                        className="block text-xs text-gray-600 @min-[55rem]:hidden dark:text-gray-400"
                      >
                        {columns[i]}
                      </span>
                      <div>{value}</div>
                    </td>
                  ))}
                  <td role="cell" className="col-span-full @min-[55rem]:py-3">
                    <div className="flex flex-wrap gap-2 @min-[55rem]:w-48">
                      {row.status === "draft" && (
                        <Link
                          href={"/scenarios/" + row.id + "/freeze"}
                          aria-label={"Tinjau & Simpan Salinan " + row.name}
                          className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                        >
                          Tinjau &amp; Simpan Salinan
                        </Link>
                      )}
                      <button
                        type="button"
                        aria-label={"Ubah " + row.name}
                        disabled={pending || uncertain}
                        onClick={() => {
                          setSelected(row);
                          setError("");
                          setFieldErrors({});
                        }}
                        className={action}
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        aria-label={"Hapus " + row.name}
                        disabled={pending || uncertain}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Hapus Scenario “${row.name}”? Tindakan ini tidak dapat dibatalkan.`,
                            )
                          )
                            void mutate("DELETE", row.id);
                        }}
                        className={action}
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm leading-6 text-gray-600 dark:text-gray-300">
        Target Pelanggan adalah jumlah yang direncanakan. Jumlah pesanan dapat
        berbeda. Salinan Tersimpan menghitung Benchmark Case yang berhasil
        disimpan. Terakhir Disimpan menunjukkan waktu pembuatan salinan terbaru.
        Perubahan rencana setelah itu tidak ikut tersimpan dalam salinan
        tersebut.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={loading || pending || !after}
          onClick={() => refresh()}
          className={action}
        >
          Halaman pertama
        </button>
        <button
          type="button"
          disabled={loading || pending || !next}
          onClick={() => next && refresh(next)}
          className={action}
        >
          Berikutnya
        </button>
      </div>
      <div
        className="flex flex-wrap gap-3"
        role="group"
        aria-label="Paginasi pilihan gudang"
      >
        <button
          type="button"
          disabled={pending || depotLoading}
          onClick={() => refreshDepots(depotAfter)}
          className={action}
        >
          Muat ulang pilihan gudang
        </button>
        <button
          type="button"
          disabled={pending || depotLoading || !depotAfter}
          onClick={() => refreshDepots()}
          className={action}
        >
          Gudang halaman pertama
        </button>
        <button
          type="button"
          disabled={pending || depotLoading || !depotNext}
          onClick={() => depotNext && refreshDepots(depotNext)}
          className={action}
        >
          Gudang berikutnya
        </button>
      </div>
      <ScenarioForm
        key={selected?.id ?? "new"}
        initial={selected}
        pending={pending}
        blocked={uncertain || loading || readFailed}
        depots={depots}
        depotLoading={depotLoading}
        depotError={depotError}
        fieldErrors={fieldErrors}
        onCancel={() => {
          setSelected(null);
          setFieldErrors({});
        }}
        onSave={(input) =>
          mutate(selected ? "PUT" : "POST", selected?.id, input)
        }
      />
    </div>
  );
}
