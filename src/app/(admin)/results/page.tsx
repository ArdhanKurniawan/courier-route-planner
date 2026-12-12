import type { Metadata } from "next";
import BenchmarkAdminPage from "@/components/benchmark-cases/benchmark-admin-page";
import LocalArtifactResults from "@/components/results/local-artifact-results";

export const metadata: Metadata = { title: "Results" };
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function ResultsPage() {
  return (
    <BenchmarkAdminPage title="Results" description="Analisis deskriptif eksperimen formal dari file lokal."
      unavailableMessage="Halaman Results belum tersedia.">
      <LocalArtifactResults />
    </BenchmarkAdminPage>
  );
}
