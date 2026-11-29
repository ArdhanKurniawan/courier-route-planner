import type { Metadata } from "next";
import BenchmarkAdminPage from "@/components/benchmark-cases/benchmark-admin-page";
import OptimizationPanel from "@/components/optimization/optimization-panel";

export const metadata: Metadata = { title: "Run Optimization" };
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function RunOptimizationPage() {
  return (
    <BenchmarkAdminPage
      title="Run Optimization"
      description="Jalankan optimasi operasional memakai Benchmark Case dan Distance Matrix tersimpan."
      unavailableMessage="Run Optimization belum tersedia. Hubungi pemilik aplikasi."
    >
      <OptimizationPanel />
    </BenchmarkAdminPage>
  );
}
