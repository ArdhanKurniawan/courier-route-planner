import { z } from "zod";

const lat = z.number().min(-85).max(85);
const lng = z.number().min(-180).max(180);
export const academicBounds = z.strictObject({
  south: lat, west: lng, north: lat, east: lng,
}).refine(({ south, west, north, east }) => south < north && west < east);

export type AcademicBounds = z.infer<typeof academicBounds>;

const coordinate = z.strictObject({
  latitude: lat, longitude: lng, kind: z.enum(["depot", "order"]),
});
const source = z.strictObject({
  version: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/u),
  bounds: academicBounds,
  points: z.array(coordinate).min(2).max(5000),
});
const catalogSchema = z.array(source).max(50);
export const storedAcademicBasemap = z.strictObject({
  version: source.shape.version,
  inputHash: z.string().regex(/^[a-f0-9]{64}$/u),
  bounds: academicBounds,
});

type Snapshot = {
  inputHash: string;
  nodes: readonly { latitude: number; longitude: number; kind: string; address: string | null }[];
};

export function reviewedTileBounds(reviewed: AcademicBounds, tile: AcademicBounds) {
  return tile.south >= reviewed.south && tile.west >= reviewed.west &&
    tile.north <= reviewed.north && tile.east <= reviewed.east;
}

export function academicBasemapEvidence(raw: string | undefined, snapshot: Snapshot, version?: string) {
  if (!raw || raw.length > 1_000_000 || snapshot.nodes.length < 2 ||
      snapshot.nodes[0].kind !== "depot" || snapshot.nodes.slice(1).some((point) => point.kind !== "order")) return null;
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return null;
  }
  const catalog = catalogSchema.safeParse(input);
  if (!catalog.success || new Set(catalog.data.map((entry) => entry.version)).size !== catalog.data.length) return null;

  const pointKey = ({ kind, latitude, longitude }: Pick<Snapshot["nodes"][number], "kind" | "latitude" | "longitude">) =>
    JSON.stringify([kind, latitude, longitude]);

  for (const entry of catalog.data) {
    if (version !== undefined && entry.version !== version) continue;
    const keys = new Set(entry.points.map(pointKey));
    const { south, west, north, east } = entry.bounds;
    if (snapshot.nodes.every((node) => !node.address?.trim() &&
      node.latitude > south && node.latitude < north &&
      node.longitude > west && node.longitude < east && keys.has(pointKey(node)))) {
      return { version: entry.version, inputHash: snapshot.inputHash, bounds: entry.bounds };
    }
  }
  return null;
}

export function verifyAcademicBasemap(raw: string | undefined, snapshot: Snapshot, evidence: unknown) {
  const parsed = storedAcademicBasemap.safeParse(evidence);
  if (!parsed.success || parsed.data.inputHash !== snapshot.inputHash) return null;
  const current = academicBasemapEvidence(raw, snapshot, parsed.data.version);
  return current && JSON.stringify(current.bounds) === JSON.stringify(parsed.data.bounds)
    ? current.bounds : null;
}

export function xyzTileBounds(x: number, y: number, z: number): AcademicBounds | null {
  if (!Number.isInteger(z) || z < 0 || z > 19) return null;
  const scale = 2 ** z;
  if (![x, y].every((v) => Number.isInteger(v) && v >= 0 && v < scale)) return null;
  const latitude = (row: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * row / scale))) * 180 / Math.PI;
  return {
    north: latitude(y), south: latitude(y + 1),
    west: 360 * x / scale - 180, east: 360 * (x + 1) / scale - 180,
  };
}
