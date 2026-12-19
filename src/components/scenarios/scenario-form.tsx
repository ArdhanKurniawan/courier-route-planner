"use client";
import { patternLabels } from "./scenario-labels";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { DepotDTO } from "@/lib/validation/depot";
import {
  distributionPatterns,
  parseScenarioInput,
  type ScenarioSummary,
  type ScenarioInput,
} from "@/lib/validation/scenario";

const fieldLabels: Record<string, string> = {
  name: "Nama Scenario",
  depotId: "Nama Gudang",
  distributionPattern: "Pola Sebaran Pelanggan",
  customerCount: "Target Pelanggan",
  radiusMinM: "Radius minimum",
  radiusMaxM: "Radius maksimum",
  generationSeed: "Angka Acuan",
};
const optionalKeys = ["radiusMinM", "radiusMaxM", "generationSeed"];
type Props = {
  initial: ScenarioSummary | null;
  pending: boolean;
  blocked: boolean;
  depots: DepotDTO[];
  depotLoading: boolean;
  depotError: boolean;
  fieldErrors: Record<string, string[]>;
  onSave: (input: ScenarioInput) => Promise<boolean>;
  onCancel: () => void;
};
export default function ScenarioForm({
  initial,
  pending,
  blocked,
  depots,
  depotLoading,
  depotError,
  fieldErrors,
  onSave,
  onCancel,
}: Props) {
  const lock = useRef(false);
  const [name, setName] = useState(initial?.name ?? "");
  const [depotId, setDepotId] = useState(initial?.depotId ?? "");
  const [pattern, setPattern] = useState(
    initial?.distributionPattern ?? "random",
  );
  const [count, setCount] = useState(String(initial?.customerCount ?? 0));
  const [minimum, setMinimum] = useState(initial?.radiusMinM?.toString() ?? "");
  const [maximum, setMaximum] = useState(initial?.radiusMaxM?.toString() ?? "");
  const [seed, setSeed] = useState(initial?.generationSeed ?? "");
  const [error, setError] = useState("");
  const nameField = useRef<HTMLInputElement>(null);
  const options = useRef<HTMLDetailsElement>(null);
  const hasOptions =
    initial != null &&
    [initial.radiusMinM, initial.radiusMaxM, initial.generationSeed].some(
      (value) => value !== null,
    );
  useEffect(() => {
    if (options.current && optionalKeys.some((key) => fieldErrors[key]))
      options.current.open = true;
  }, [fieldErrors]);
  useEffect(() => {
    if (initial) nameField.current?.focus();
  }, [initial]);
  const choices = depots.filter(
    (depot) => depot.isActive || depot.id === initial?.depotId,
  );
  const retained = depotId && !choices.some((depot) => depot.id === depotId);
  function reset() {
    setName("");
    setDepotId("");
    setPattern("random");
    setCount("0");
    setMinimum("");
    setMaximum("");
    setSeed("");
    setError("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || pending || blocked || depotLoading || depotError)
      return;
    let input: ScenarioInput;
    try {
      input = parseScenarioInput({
        name,
        depotId,
        distributionPattern: pattern,
        customerCount: count.trim() === "" ? NaN : Number(count),
        radiusMinM: minimum.trim() === "" ? null : Number(minimum),
        radiusMaxM: maximum.trim() === "" ? null : Number(maximum),
        generationSeed: seed.trim() === "" ? null : seed.trim(),
      });
    } catch {
      if (options.current) options.current.open = true;
      setError(
        "Periksa nama, gudang dan target pelanggan. Radius maksimum harus sama atau lebih besar dari radius minimum. Gunakan bilangan bulat untuk angka acuan.",
      );
      return;
    }
    lock.current = true;
    setError("");
    try {
      if (await onSave(input)) reset();
    } finally {
      lock.current = false;
    }
  }
  const field =
    "w-full scroll-mt-24 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:border-gray-600 dark:bg-gray-900";
  return (
    <form
      aria-label="Form scenario"
      onSubmit={submit}
      className="space-y-4 border-t border-gray-200 pt-5 dark:border-gray-700"
    >
      <h3 className="text-lg font-medium">
        {initial ? "Ubah Scenario" : "Tambah Scenario"}
      </h3>
      <p className="text-sm">
        {initial
          ? "Anda dapat mengubah rencana ini. Salinan yang telah disimpan tidak ikut berubah."
          : "Beri nama rencana dan pilih gudang aktif sebagai tempat berangkat dan kembali."}
      </p>
      <fieldset
        disabled={pending || blocked || depotLoading || depotError}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div>
          <label htmlFor="scenario-name" className="mb-1 block text-sm">
            Nama Scenario
          </label>
          <input
            id="scenario-name" ref={nameField}
            required
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={field}
          />
        </div>
        <div>
          <label htmlFor="scenario-depot" className="mb-1 block text-sm">
            Nama Gudang
          </label>
          <select
            id="scenario-depot"
            required
            value={depotId}
            onChange={(e) => setDepotId(e.target.value)}
            className={field}
          >
            <option value="">Pilih gudang aktif</option>
            {retained && (
              <option value={depotId}>
                {initial?.depotId === depotId
                  ? initial.depotName +
                    (initial.depotIsActive ? "" : " (nonaktif)")
                  : "Gudang " + depotId}{" "}
                (dipertahankan)
              </option>
            )}
            {choices.map((depot) => (
              <option key={depot.id} value={depot.id}>
                {depot.name}
                {depot.isActive ? "" : " (nonaktif, referensi tersimpan)"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="scenario-pattern" className="mb-1 block text-sm">
            Pola Sebaran Pelanggan
          </label>
          <select
            id="scenario-pattern"
            value={pattern}
            onChange={(e) => setPattern(e.target.value as typeof pattern)}
            className={field}
          >
            {distributionPatterns.map((value) => (
              <option key={value} value={value}>
                {patternLabels[value]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="scenario-count" className="mb-1 block text-sm">
            Target Pelanggan
          </label>
          <input
            id="scenario-count"
            aria-describedby="scenario-count-help"
            type="number"
            min="0"
            max="2147483647"
            step="1"
            required
            value={count}
            onChange={(e) => setCount(e.target.value)}
            className={field}
          />
          <p
            id="scenario-count-help"
            className="mt-1 text-sm text-gray-600 dark:text-gray-400"
          >
            Jumlah yang direncanakan. Anda tetap dapat menambahkan pesanan
            melebihi target.
          </p>
        </div>
        <details
          ref={options}
          open={hasOptions}
          onInvalidCapture={(event) => {
            event.currentTarget.open = true;
          }}
          className="rounded-xl border border-gray-200 p-4 sm:col-span-2 dark:border-gray-700"
        >
          <summary className="cursor-pointer font-medium">
            Pengaturan Simulasi (Opsional)
          </summary>
          <p className="mt-2 text-sm">
            Untuk simulasi, Anda dapat membatasi jarak titik dari gudang.
            Kosongkan jika tidak diperlukan.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scenario-minimum" className="mb-1 block text-sm">
                Radius minimum (m)
              </label>
              <input
                id="scenario-minimum"
                type="number"
                min="0"
                max="2147483647"
                step="1"
                value={minimum}
                onChange={(e) => setMinimum(e.target.value)}
                className={field}
              />
            </div>
            <div>
              <label htmlFor="scenario-maximum" className="mb-1 block text-sm">
                Radius maksimum (m)
              </label>
              <input
                id="scenario-maximum"
                type="number"
                min="0"
                max="2147483647"
                step="1"
                value={maximum}
                onChange={(e) => setMaximum(e.target.value)}
                className={field}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="scenario-seed" className="mb-1 block text-sm">
                Angka Acuan (Seed)
              </label>
              <input
                id="scenario-seed"
                aria-describedby="scenario-seed-help"
                type="text"
                inputMode="numeric"
                maxLength={20}
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                className={field}
              />
              <p id="scenario-seed-help" className="mt-1 text-sm">
                Gunakan bilangan bulat untuk membantu mengulangi simulasi dengan
                pengaturan yang sama.
              </p>
            </div>
          </div>
        </details>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button
            type="submit"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {initial ? "Simpan perubahan" : "Tambah Scenario"}
          </button>
          <button
            type="button"
            onClick={() => {
              reset();
              onCancel();
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-700"
          >
            Batal
          </button>
        </div>
      </fieldset>
      {depotLoading && <p role="status">Memuat pilihan gudang…</p>}
      {depotError && (
        <p role="alert">
          Pilihan gudang belum dapat dimuat. Muat ulang pilihan gudang.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-error-700 dark:text-error-300">
          {error}
        </p>
      )}
      {Object.keys(fieldErrors).length > 0 && (
        <p role="alert">
          Periksa kembali isian{" "}
          {Object.keys(fieldErrors)
            .map((key) => fieldLabels[key])
            .join(", ")}
          .
        </p>
      )}
    </form>
  );
}
