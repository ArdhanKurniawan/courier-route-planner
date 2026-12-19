import type { Metadata } from "next";
import BenchmarkAdminPage from "@/components/benchmark-cases/benchmark-admin-page";
import FreezePanel from "@/components/benchmark-cases/freeze-panel";

export const metadata: Metadata = { title: "Tinjau & Simpan Salinan" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function FreezePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <BenchmarkAdminPage
      title="Tinjau & Simpan Salinan"
      description="Periksa gudang dan semua tujuan pengiriman. Membuka halaman ini belum menyimpan salinan."
    >
      <FreezePanel key={id} scenarioId={id} />
    </BenchmarkAdminPage>
  );
}
