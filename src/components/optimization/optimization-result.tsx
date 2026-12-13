import type { StoredExperimentAttempt } from "@/lib/validation/optimization-result";
import OptimizationRouteVisualization from "./optimization-route-visualization";

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });
const percentage = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6 });

function distance(meters: number) {
  return meters >= 1000
    ? number.format(meters / 1000) + " km"
    : number.format(meters) + " m";
}

export default function OptimizationResult({
  result,
}: {
  result: StoredExperimentAttempt;
}) {
  const metrics = result.metrics;
  const items = metrics
    ? [
        ["Jarak awal NN", distance(metrics.baselineDistanceM)],
        ["Jarak Hybrid NN + 2-Opt", distance(metrics.hybridDistanceM)],
        ["Penghematan jarak", distance(metrics.distanceSavedM)],
        [
          "Persentase perbaikan",
          metrics.improvementPercentage === null
            ? "Tidak berlaku"
            : percentage.format(metrics.improvementPercentage) + "%",
        ],
        [
          "Waktu komputasi Hybrid",
          number.format(metrics.executionTimeMs) + " ms",
        ],
        ["Jumlah pelanggan", metrics.customerCount],
        ["Pelanggan dikunjungi", metrics.visitedCustomerCount],
        ["Validitas rute", metrics.routeValid ? "Valid" : "Tidak valid"],
        ["Pass 2-Opt", metrics.twoOptPasses],
        ["Perbaikan diterima", metrics.acceptedImprovements],
      ]
    : [];

  return (
    <section
      aria-labelledby="optimization-result-heading"
      className="space-y-4 border-t border-gray-200 pt-5 dark:border-gray-800"
    >
      <div>
        <h2
          id="optimization-result-heading"
          className="text-lg font-semibold text-gray-900 dark:text-white"
        >
          Hasil optimasi
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Eksperimen #{result.experimentId} · Run {result.runNumber} · Percobaan{" "}
          {result.attemptNumber} · <span>{result.timingKind}</span>
        </p>
      </div>
      {result.status === "failed" ? (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          Optimasi gagal. Percobaan tersimpan dengan kode {result.failureCode}.
        </p>
      ) : (
        <>
          <p
            role="status"
            className="text-sm text-success-700 dark:text-success-400"
          >
            Optimasi berhasil dan hasil tersimpan.
          </p>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-gray-200 p-3 dark:border-gray-800"
              >
                <dt className="text-sm text-gray-600 dark:text-gray-400">
                  {label}
                </dt>
                <dd className="mt-1 font-semibold text-gray-900 tabular-nums dark:text-white">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {(["baseline", "hybrid"] as const).map((kind) => (
              <div key={kind} className="min-w-0">
                <dt className="font-medium text-gray-900 dark:text-white">
                  {kind === "baseline" ? "Urutan NN" : "Urutan Hybrid"} (0 =
                  Depot)
                </dt>
                <dd className="mt-1 break-words text-gray-600 tabular-nums dark:text-gray-400">
                  {result.routePoints
                    .filter((point) => point.routeKind === kind)
                    .map((point) => point.nodeIndex)
                    .join(" → ")}
                </dd>
              </div>
            ))}
          </dl>
          <OptimizationRouteVisualization attempt={result} />
        </>
      )}
    </section>
  );
}
