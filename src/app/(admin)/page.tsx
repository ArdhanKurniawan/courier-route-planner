import type { Metadata } from "next";
import Link from "next/link";
import ComponentCard from "@/components/common/ComponentCard";

export const metadata: Metadata = { title: "Dashboard" };

const shortcut = "rounded-sm font-medium text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:text-brand-400";

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">
          Courier Route Planner
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Web Admin Route Optimization
        </p>
      </div>
      <ComponentCard
        title="Alur kerja"
        desc="Pengelolaan data dan eksperimen memerlukan sesi admin."
      >
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-gray-700 dark:text-gray-300">
          <li>
            Siapkan Depot dan Order untuk suatu <Link href="/scenarios" className={shortcut}>Scenario</Link>.
            Periksa posisi titik di <Link href="/map" className={shortcut}>Map</Link>.
          </li>
          <li>
            Freeze Scenario, lalu buka <Link href="/benchmark-cases" className={shortcut}>Benchmark Cases</Link> untuk
            memeriksa snapshot dan matriks. Pembuatan matriks mengikuti konfigurasi environment.
          </li>
          <li>
            Buka <Link href="/optimization" className={shortcut}>Run Optimization</Link> untuk memakai matriks beku
            tersimpan dan membandingkan jarak NN awal dengan Hybrid NN + 2-Opt.
          </li>
          <li>
            Analisis JSONL lokal di <Link href="/results" className={shortcut}>Results</Link>.
            CSV batch tersimpan tersedia dari detail <Link href="/experiments#riwayat-formal" className={shortcut}>Riwayat formal</Link> di Testing.
          </li>
        </ol>
        <Link href="/about" className={shortcut}>Lihat informasi aplikasi</Link>
      </ComponentCard>
    </div>
  );
}
