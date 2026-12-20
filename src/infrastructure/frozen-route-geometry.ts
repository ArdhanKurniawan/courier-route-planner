import "server-only";

import {
  matrixProviderEndpoints,
  type DistanceMatrixSnapshot,
  type MatrixProviderId,
} from "@/domain/distance-matrix";
import { validateClosedTour, type Route } from "@/domain/route-validator";
import { roadGraphVersion } from "@/lib/validation/road-geometry";
import { createOsrmClient, OsrmError } from "./osrm-client";

type RouteCapability = Readonly<{
  provider: MatrixProviderId;
  profile: string;
  maxWaypoints: number;
  timeoutMs: number;
  // A caller must explicitly supply its approved, quota-reserved transport.
  reserve: (signal?: AbortSignal) => Promise<typeof fetch | null>;
}>;

function boundProvider(snapshot: DistanceMatrixSnapshot) {
  const provider = snapshot.provenance.actualProvider;
  return provider && matrixProviderEndpoints[provider] === snapshot.endpoint
    ? provider
    : null;
}

type UnavailableReason =
  | "DISABLED"
  | "PROVENANCE_UNAVAILABLE"
  | "CAPABILITY_MISMATCH"
  | "WAYPOINT_LIMIT"
  | "INVALID_TOUR"
  | "QUOTA_UNAVAILABLE"
  | "RATE_LIMIT"
  | "UNREACHABLE"
  | "TIMEOUT"
  | "CANCELLED"
  | "INVALID_RESPONSE"
  | "PROVIDER_UNAVAILABLE";

function unavailable(reason: UnavailableReason) {
  return { status: "unavailable" as const, reason };
}

/** Consumes a verified frozen snapshot. No deployed path supplies a capability. */
export async function readFrozenRouteGeometry(
  snapshot: DistanceMatrixSnapshot,
  route: Route,
  capability?: RouteCapability,
  signal?: AbortSignal,
) {
  const provider = boundProvider(snapshot);
  if (!provider) return unavailable("PROVENANCE_UNAVAILABLE");
  if (!capability) return unavailable("DISABLED");
  if (
    capability.provider !== provider ||
    capability.profile !== snapshot.profile ||
    !Number.isSafeInteger(capability.timeoutMs) ||
    capability.timeoutMs < 1 ||
    capability.timeoutMs > 2_147_483_647
  )
    return unavailable("CAPABILITY_MISMATCH");

  try {
    validateClosedTour(route, snapshot.nodeOrder.length);
  } catch {
    return unavailable("INVALID_TOUR");
  }
  if (
    !Number.isSafeInteger(capability.maxWaypoints) ||
    route.length > capability.maxWaypoints
  )
    return unavailable("WAYPOINT_LIMIT");
  if (signal?.aborted) return unavailable("CANCELLED");

  const fetcher = await Promise.resolve()
    .then(() => capability.reserve(signal))
    .catch(() => null);
  if (!fetcher) return unavailable("QUOTA_UNAVAILABLE");

  const baseUrl = matrixProviderEndpoints[provider];
  const profile = snapshot.profile;
  try {
    const client = createOsrmClient({
      baseUrl,
      profile,
      fetcher,
      timeoutMs: capability.timeoutMs,
    });
    const { geometry, dataVersion } = await client.getRouteGeometry(
      {
        baseUrl,
        profile,
        nodes: snapshot.nodeOrder,
        sources: snapshot.snapping.map(({ source }) => ({
          location: [source.longitude, source.latitude],
        })),
        destinations: snapshot.snapping.map(({ destination }) => ({
          location: [destination.longitude, destination.latitude],
        })),
      },
      route,
      signal,
    );
    const positions = geometry.coordinates.map(
      ([longitude, latitude]): [number, number] => [latitude, longitude],
    );
    return {
      status: "ready" as const,
      positions,
      routeDataVersion: roadGraphVersion.safeParse(dataVersion).data ?? null,
    };
  } catch (error) {
    if (error instanceof OsrmError) {
      if (error.code === "TIMEOUT") return unavailable("TIMEOUT");
      if (error.code === "ABORTED") return unavailable("CANCELLED");
      if (error.httpStatus === 429) return unavailable("RATE_LIMIT");
      if (error.providerCode === "TooBig") return unavailable("WAYPOINT_LIMIT");
      if (error.code === "UNREACHABLE") return unavailable("UNREACHABLE");
      if (
        ["INVALID_RESPONSE", "INVALID_GEOMETRY", "WAYPOINT_MISMATCH"].includes(
          error.code,
        )
      )
        return unavailable("INVALID_RESPONSE");
    }
    return unavailable("PROVIDER_UNAVAILABLE");
  }
}
