import { notFound, redirect } from "next/navigation";

export const dynamicParams = false;
const legacyModules = ["benchmark-batches", "export-results"];

export function generateStaticParams() {
  return legacyModules.map((module) => ({ module }));
}

export default async function LegacyResearchModule({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  if (!legacyModules.includes(module)) notFound();
  redirect("/experiments#riwayat-formal");
}
