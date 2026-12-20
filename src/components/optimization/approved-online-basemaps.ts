import type { OptimizationVisualization } from "@/lib/validation/optimization-visualization";

type ApprovedBasemap = Readonly<
  Pick<
    OptimizationVisualization,
    "benchmarkCaseId" | "inputHash" | "distanceMatrixId" | "matrixHash"
  >
>;

// Add an entry only after the owner approves this exact public/synthetic snapshot
// for OSM tile use. These values come from the server-verified visualization.
// Fixture approvals belong in tests only.
export const approvedOnlineBasemaps: readonly ApprovedBasemap[] = [
  {
    benchmarkCaseId: "180001",
    inputHash: "662e0a2ae839ecff3e57da4676cbacc7c84f551746cca4f795ed358b7b4b29ba",
    distanceMatrixId: "60001",
    matrixHash: "12c97e1a5115e3b7eefacd1731218089d56ab286d83cc764fdc03c33a02818a7",
  },
];
