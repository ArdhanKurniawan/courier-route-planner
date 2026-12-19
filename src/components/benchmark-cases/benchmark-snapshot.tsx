import { patternLabels } from "@/components/scenarios/scenario-labels";
import type { BenchmarkInputSnapshot } from "@/domain/benchmark-input";

export function FrozenTime({ value }: { value: string }) {
  return (
    <time dateTime={value}>
      {value.replace("T", " ").replace(/Z$/u, " UTC")}
    </time>
  );
}

export default function BenchmarkSnapshot({
  snapshot,
  preview = false,
}: {
  preview?: boolean;
  snapshot: BenchmarkInputSnapshot;
}) {
  const { scenario, nodes, provenance } = snapshot;
  const mismatch =
    snapshot.configuredCustomerCount !== snapshot.actualOrderCount;
  const pointLabels = [
    "Indeks",
    "Jenis",
    "ID sumber",
    "Nama",
    "Latitude",
    "Longitude",
  ];
  const values = [
    ["Scenario", scenario.name],
    [preview ? "Gudang" : "Depot", nodes[0].name],
    [
      preview ? "Target Pelanggan" : "Pelanggan (konfigurasi)",
      snapshot.configuredCustomerCount,
    ],
    [preview ? "Pesanan Aktual" : "Order aktual", snapshot.actualOrderCount],
    [preview ? "Total Titik" : "Total points", snapshot.pointCount],
    ["Versi input", snapshot.version],
  ];
  return (
    <div className="space-y-5">
      <dl className="grid gap-4 rounded-xl border border-gray-200 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3 dark:border-gray-700">
        {values.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-gray-600 dark:text-gray-400">{label}</dt>
            <dd className="mt-1 break-words font-semibold text-gray-900 dark:text-white">
              {value}
            </dd>
          </div>
        ))}
        <div className="min-w-0 sm:col-span-2 lg:col-span-3">
          <dt className="text-gray-600 dark:text-gray-400">SHA-256 input</dt>
          <dd className="mt-1 break-all font-mono text-gray-900 dark:text-white">
            {snapshot.inputHash}
          </dd>
        </div>
      </dl>
      {mismatch && (
        <p className="rounded-lg bg-warning-50 px-4 py-3 text-sm text-warning-800 dark:bg-warning-500/15 dark:text-warning-300">
          {preview
            ? `Ada ${snapshot.actualOrderCount} pesanan, ${snapshot.actualOrderCount < snapshot.configuredCustomerCount ? "lebih sedikit" : "lebih banyak"} dari target ${snapshot.configuredCustomerCount} pelanggan. Salinan akan menggunakan seluruh ${snapshot.actualOrderCount} pesanan yang tersedia.`
            : "Jumlah pelanggan konfigurasi berbeda dari jumlah Order aktual. Snapshot menggunakan seluruh Order aktual."}
        </p>
      )}
      <details className="rounded-xl border border-gray-200 p-4 text-sm dark:border-gray-700">
        <summary className="cursor-pointer font-semibold">
          {preview ? "Rincian teknis dan asal data" : "Metadata dan provenance"}
        </summary>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <dt>Scenario ID</dt>
            <dd>{scenario.id}</dd>
          </div>
          <div>
            <dt>Depot ID</dt>
            <dd>{nodes[0].id}</dd>
          </div>
          <div>
            <dt>Pola distribusi</dt>
            <dd>
              {preview
                ? patternLabels[scenario.distributionPattern]
                : scenario.distributionPattern}
            </dd>
          </div>
          <div>
            <dt>Radius (m)</dt>
            <dd>
              {scenario.radiusMinM ?? "—"}–{scenario.radiusMaxM ?? "—"}
            </dd>
          </div>
          <div>
            <dt>Seed</dt>
            <dd>{scenario.generationSeed ?? "—"}</dd>
          </div>
          <div>
            <dt>Versi generator</dt>
            <dd>{scenario.generatorVersion ?? "Tidak diketahui"}</dd>
          </div>
          {provenance.benchmarkCaseId && (
            <div>
              <dt>Benchmark Case ID</dt>
              <dd>{provenance.benchmarkCaseId}</dd>
            </div>
          )}
          {provenance.frozenAt && (
            <div>
              <dt>Waktu freeze</dt>
              <dd>
                <FrozenTime value={provenance.frozenAt} />
              </dd>
            </div>
          )}
          {provenance.gitCommitSha && (
            <div>
              <dt>Git commit</dt>
              <dd className="break-all font-mono">{provenance.gitCommitSha}</dd>
            </div>
          )}
        </dl>
      </details>
      <div className={preview ? "@container" : "overflow-x-auto"}>
        <table
          role="table"
          className={
            preview
              ? "block w-full text-left text-sm @min-[44rem]:table"
              : "w-full text-left text-sm"
          }
        >
          <caption className="sr-only">Urutan node snapshot</caption>
          <thead
            role="rowgroup"
            className={
              preview
                ? "sr-only @min-[44rem]:not-sr-only @min-[44rem]:table-header-group"
                : "border-b border-gray-200 dark:border-gray-700"
            }
          >
            <tr role="row">
              {pointLabels.map((column) => (
                <th
                  key={column}
                  scope="col"
                  role="columnheader"
                  className="p-3"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            role="rowgroup"
            className={
              preview ? "grid gap-3 @min-[44rem]:table-row-group" : undefined
            }
          >
            {nodes.map((node) => {
              const depot = node.kind === "depot";
              const kind = preview
                ? depot
                  ? "Gudang"
                  : "Pesanan"
                : depot
                  ? "Depot"
                  : "Order";
              return (
                <tr
                  role="row"
                  key={node.index}
                  className={
                    preview
                      ? "grid grid-cols-2 gap-3 rounded-lg border border-gray-200 p-3 @min-[44rem]:table-row @min-[44rem]:border-x-0 dark:border-gray-700"
                      : "border-b border-gray-100 dark:border-gray-800"
                  }
                >
                  {[
                    node.index,
                    kind,
                    node.id,
                    depot ? (
                      node.name
                    ) : (
                      <div key="customer">
                        {node.customerName}
                        <div className="mt-1 text-gray-600 dark:text-gray-400">
                          {node.orderCode}
                        </div>
                      </div>
                    ),
                    node.latitude,
                    node.longitude,
                  ].map((value, i) => (
                    <td
                      role="cell"
                      key={pointLabels[i]}
                      className={
                        preview
                          ? "min-w-0 tabular-nums [overflow-wrap:anywhere] @min-[44rem]:p-3"
                          : "p-3 tabular-nums"
                      }
                    >
                      {preview && (
                        <span
                          aria-hidden="true"
                          className="block text-xs text-gray-600 @min-[44rem]:hidden dark:text-gray-400"
                        >
                          {pointLabels[i]}
                        </span>
                      )}
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
