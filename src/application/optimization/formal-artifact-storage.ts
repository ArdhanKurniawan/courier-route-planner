import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";

export const formalArtifactChunkBytes = 128 * 1024;

export type FormalArtifactStorageMetadata = Readonly<{
  byteCount: number;
  chunkCount: number;
  artifactSha256: string;
}>;
export type FormalArtifactHexRow = Readonly<{ ordinal: number; hex: string }>;

export class FormalArtifactStorageError extends Error {
  constructor() {
    super("CORRUPT_ARTIFACT_STORAGE");
  }
}

function validByteCount(size: number) {
  return Number.isInteger(size) && size > 0 && size <= formalArtifactLimits.bytes;
}

// The input has already passed JSONL validation. Preserve byte boundaries independently of UTF-8.
export function chunkFormalArtifact(input: Uint8Array) {
  const byteCount = input.byteLength;
  if (!validByteCount(byteCount)) throw new Error("INVALID_ARTIFACT_SIZE");

  const chunkCount = Math.ceil(byteCount / formalArtifactChunkBytes);
  const hash = createHash("sha256");
  const chunks = Array.from({ length: chunkCount }, (_, ordinal) => {
    const start = ordinal * formalArtifactChunkBytes;
    const bytes = new Uint8Array(input.subarray(start, start + formalArtifactChunkBytes));
    hash.update(bytes);
    return { ordinal, bytes };
  });
  return { metadata: { byteCount, chunkCount, artifactSha256: hash.digest("hex") }, chunks };
}

// Rows must arrive in SQL ORDER BY chunk_ordinal order. Missing or corrupted rows fail closed.
export function restoreFormalArtifactBytes(
  { byteCount, chunkCount, artifactSha256 }: FormalArtifactStorageMetadata,
  rows: readonly FormalArtifactHexRow[],
) {
  const corrupt = () => new FormalArtifactStorageError();
  if (!validByteCount(byteCount) ||
      chunkCount !== Math.ceil(byteCount / formalArtifactChunkBytes) ||
      rows.length !== chunkCount || !/^[0-9a-f]{64}$/u.test(artifactSha256)) throw corrupt();

  const artifact = new Uint8Array(byteCount);
  for (let ordinal = 0; ordinal < rows.length; ordinal++) {
    const row = rows[ordinal];
    const offset = ordinal * formalArtifactChunkBytes;
    const bytes = Math.min(formalArtifactChunkBytes, byteCount - offset);
    if (!row || row.ordinal !== ordinal || typeof row.hex !== "string" ||
        row.hex.length !== bytes * 2 || !/^[0-9a-f]+$/iu.test(row.hex)) throw corrupt();
    artifact.set(Buffer.from(row.hex, "hex"), offset);
  }
  if (createHash("sha256").update(artifact).digest("hex") !== artifactSha256) throw corrupt();
  return artifact;
}
