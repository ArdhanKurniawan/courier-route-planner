import "server-only";
import { z } from "zod";
import { basemapApproval, issueBasemapPermit } from "@/domain/basemap-policy";

const approvalsSchema = z.array(basemapApproval).max(100);
type Approval = z.infer<typeof basemapApproval>;

function scopeKey({ environment, origin, benchmarkCaseId, inputHash, distanceMatrixId, matrixHash }:
  Pick<Approval, "environment" | "origin" | "benchmarkCaseId" | "inputHash" | "distanceMatrixId" | "matrixHash">) {
  return JSON.stringify([environment, origin, benchmarkCaseId, inputHash, distanceMatrixId, matrixHash]);
}

export function configuredBasemapPermit(scope: Parameters<typeof scopeKey>[0], now: number) {
  const raw = process.env.OSM_BASEMAP_APPROVALS;
  if (!raw || raw.length > 100_000) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const entries = approvalsSchema.safeParse(parsed);
  if (!entries.success) return null;
  const approvals = new Map(entries.data.map((entry) => [scopeKey(entry), entry]));
  if (approvals.size !== entries.data.length) return null;
  return issueBasemapPermit(scope, approvals.get(scopeKey(scope)), now);
}
