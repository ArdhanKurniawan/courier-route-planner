import type { Metadata } from "next";
import BenchmarkAdminPage from "@/components/benchmark-cases/benchmark-admin-page";
import FormalExperimentsPanel from "@/components/experiments/formal-experiments-panel";
import FormalHistoryPanel from "@/components/experiments/formal-history-panel";
import { isFormalHistoryAvailable } from "@/lib/http/formal-history-api";

export const metadata: Metadata = { title: "Experiments" };
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function ExperimentsPage() {
  return (
    <BenchmarkAdminPage title="Experiments" unavailableMessage="Halaman Experiments belum tersedia.">
      <div className="space-y-6">
        <FormalExperimentsPanel />
        <FormalHistoryPanel enabled={isFormalHistoryAvailable(process.env.APP_ENV ?? "")} />
      </div>
    </BenchmarkAdminPage>
  );
}
