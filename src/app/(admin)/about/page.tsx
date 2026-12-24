import type { Metadata } from "next";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";

export const metadata: Metadata = { title: "About / Environment Info" };

export default function About() {
  return (
    <>
      <PageBreadcrumb pageTitle="About / Environment Info" />
      <ComponentCard
        title="Courier Route Planner"
        desc="Web Admin Route Optimization"
      >
        <dl className="space-y-4 text-sm text-gray-600 dark:text-gray-400">
          <div>
            <dt className="font-medium text-gray-800 dark:text-white/90">
              Cakupan MVP
            </dt>
            <dd className="mt-1">
              Pengelolaan Depot, Scenario, dan Order serta optimasi satu kendaraan
              dengan Hybrid Nearest Neighbor + 2-Opt. Tur dimulai dan berakhir di
              satu Depot. Jarak NN awal dan Hybrid memakai matriks jalan beku yang sama.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-gray-800 dark:text-white/90">
              UI baseline
            </dt>
            <dd className="mt-1">
              TailAdmin Next.js Free (MIT), Next.js App Router, TypeScript,
              Tailwind CSS.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-gray-800 dark:text-white/90">
              Ketersediaan fitur
            </dt>
            <dd className="mt-1">
              Pembuatan matriks mengikuti konfigurasi environment dan provider.
              Results menganalisis file lokal dengan tingkat bukti awal. Riwayat formal
              dan CSV batch tersimpan memakai data di lingkungan ini. Impor formal dan
              penyimpanan riwayat dari browser dinonaktifkan.
            </dd>
          </div>
        </dl>
      </ComponentCard>
    </>
  );
}
