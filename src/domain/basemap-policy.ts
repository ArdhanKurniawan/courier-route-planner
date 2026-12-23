import { z } from "zod";

export const basemapPolicyVersion = 1;
export const maxBasemapPermitMs = 60_000;
const positiveVersion = z.number().int().positive().safe();
const timestamp = z.number().int().nonnegative().safe();
const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const id = z.string().regex(/^[1-9][0-9]{0,18}$/u).refine(
  (value) => value.length < 19 || value <= "9223372036854775807",
);
const reference = z.string().regex(/^[A-Za-z0-9_-]{1,96}$/u);

export const basemapScope = z.strictObject({
  environment: z.enum(["development", "testing", "production"]),
  origin: z.string().max(253).pipe(z.url()).refine((value) => URL.parse(value)?.origin === value),
  benchmarkCaseId: id,
  inputHash: hash,
  distanceMatrixId: id,
  matrixHash: hash,
}).refine(({ environment, origin }) => {
  const url = URL.parse(origin);
  return url?.protocol === "https:" ||
    (environment === "development" && url?.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
});
export type BasemapScope = z.infer<typeof basemapScope>;

export const basemapEvidence = z.strictObject({
  classification: z.enum(["public-road-reference", "synthetic"]),
  evidenceRef: reference,
  ownerApprovalRef: reference,
  reviewedAllPoints: z.literal(true),
  reviewedRouteContext: z.literal(true),
  expiresAtMs: timestamp,
});

export const basemapApproval = basemapScope.extend({
  ...basemapEvidence.shape,
  policyVersion: z.literal(basemapPolicyVersion),
  version: positiveVersion,
  status: z.literal("approved"),
});

export function isBasemapAllowed(scope: unknown, decision: unknown, now: number): boolean {
  const identity = basemapScope.safeParse(scope);
  const approval = basemapApproval.safeParse(decision);
  if (!identity.success || !approval.success || !timestamp.safeParse(now).success) return false;
  return approval.data.expiresAtMs > now &&
    Object.entries(identity.data).every(([key, value]) =>
      approval.data[key as keyof BasemapScope] === value);
}

export const basemapPermitResponse = z.strictObject({
  ttlMs: z.number().int().positive().max(maxBasemapPermitMs),
  version: positiveVersion,
});
export type BasemapPermit = Readonly<{
  startedAtMs: number;
  wallStartedAtMs: number;
  deadlineMs: number;
  wallDeadlineMs: number;
  version: number;
}>;

export function issueBasemapPermit(scope: unknown, raw: unknown, now: number) {
  const approval = basemapApproval.safeParse(raw);
  if (!approval.success || !isBasemapAllowed(scope, approval.data, now)) return null;
  return {
    ttlMs: Math.min(maxBasemapPermitMs, approval.data.expiresAtMs - now),
    version: approval.data.version,
  };
}

export function readBasemapPermit(
  raw: unknown,
  requestStartMs: number,
  now: number,
  wallStartMs: number,
  wallNowMs: number,
): BasemapPermit | null {
  const data = basemapPermitResponse.safeParse(raw);
  if (!data.success || !Number.isFinite(requestStartMs) || requestStartMs < 0 ||
    !timestamp.safeParse(wallStartMs).success || now < requestStartMs || wallNowMs < wallStartMs) return null;
  const permit = {
    startedAtMs: requestStartMs,
    wallStartedAtMs: wallStartMs,
    deadlineMs: requestStartMs + data.data.ttlMs,
    wallDeadlineMs: wallStartMs + data.data.ttlMs,
    version: data.data.version,
  };
  return canRequestBasemapTile(permit, now, wallNowMs) ? permit : null;
}

export function canRequestBasemapTile(permit: BasemapPermit | null, now: number, wallNowMs: number): boolean {
  return permit !== null && Number.isFinite(now) && now >= permit.startedAtMs &&
    Number.isFinite(permit.deadlineMs) && now < permit.deadlineMs &&
    timestamp.safeParse(wallNowMs).success &&
    wallNowMs >= permit.wallStartedAtMs && wallNowMs < permit.wallDeadlineMs;
}
