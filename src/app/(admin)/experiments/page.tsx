import type { Metadata } from "next";
import BenchmarkAdminPage from "@/components/benchmark-cases/benchmark-admin-page";
import FormalExperimentsPanel from "@/components/experiments/formal-experiments-panel";

export const metadata: Metadata = { title: "Experiments" };
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function ExperimentsPage() {
  return (
    <BenchmarkAdminPage title="Experiments" unavailableMessage="Halaman Experiments belum tersedia.">
      <FormalExperimentsPanel />
    </BenchmarkAdminPage>
  );
}
