// @vitest-environment node
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";
import {
  chunkFormalArtifact,
  formalArtifactChunkBytes,
  restoreFormalArtifactBytes,
} from "@/application/optimization/formal-artifact-storage";

const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const readRows = (bytes: Uint8Array) => {
  const packed = chunkFormalArtifact(bytes);
  return {
    metadata: packed.metadata,
    rows: packed.chunks.map(({ ordinal, bytes }) => ({ ordinal, hex: Buffer.from(bytes).toString("hex").toUpperCase() })),
  };
};

describe("formal artifact byte storage", () => {
  it.each([
    [formalArtifactChunkBytes, 1, formalArtifactChunkBytes],
    [formalArtifactChunkBytes + 1, 2, 1],
    [formalArtifactLimits.bytes - 1, 96, formalArtifactChunkBytes - 1],
    [formalArtifactLimits.bytes, 96, formalArtifactChunkBytes],
  ])("reassembles %i bytes with exact boundaries and no empty last chunk", (length, count, last) => {
    const bytes = Uint8Array.from({ length }, (_, index) => index % 257);
    const { metadata, rows } = readRows(bytes);
    expect(metadata).toEqual({ byteCount: length, chunkCount: count, artifactSha256: digest(bytes) });
    expect(rows.at(-1)?.hex.length).toBe(last * 2);
    expect(Buffer.compare(restoreFormalArtifactBytes(metadata, rows), bytes)).toBe(0);
  });

  it("keeps UTF-8 crossing a chunk boundary, CRLF/LF and an unterminated tail byte-exact", () => {
    const lead = '{"value":"';
    const input = Buffer.from(lead + "a".repeat(formalArtifactChunkBytes - lead.length - 1) + '🌱"}\r\n{}\n{"tail":"é');
    const expected = Buffer.from(input);
    const { metadata, chunks } = chunkFormalArtifact(input);
    expect(chunks[0].bytes.at(-1)).toBe(0xf0);
    expect(chunks[1].bytes[0]).toBe(0x9f);
    input.fill(0);
    const rows = chunks.map(({ ordinal, bytes }) => ({ ordinal, hex: Buffer.from(bytes).toString("hex") }));
    expect(Buffer.compare(restoreFormalArtifactBytes(metadata, rows), expected)).toBe(0);
    expect(metadata.artifactSha256).toBe(digest(expected));
  });

  it("rejects empty and oversized input before splitting", () => {
    expect(() => chunkFormalArtifact(new Uint8Array())).toThrow("INVALID_ARTIFACT_SIZE");
    expect(() => chunkFormalArtifact(new Uint8Array(formalArtifactLimits.bytes + 1))).toThrow("INVALID_ARTIFACT_SIZE");
  });

  it("rejects missing, duplicated, reordered, oversized and malformed chunks", () => {
    const { metadata, rows } = readRows(new Uint8Array(formalArtifactChunkBytes + 2));
    const [first, last] = rows;
    const variants = [
      [first],
      [first, first],
      [last, first],
      [first, { ...last, ordinal: 2 }],
      [{ ...first, hex: first.hex + "00" }, last],
      [first, { ...last, hex: "0" }],
      [first, { ...last, hex: "GGaa" }],
      [first, { ...last, hex: "0 00" }],
      [first, { ...last, hex: "0x00" }],
      [first, { ...last, hex: "0001" }],
    ];
    for (const variant of variants) expect(() => restoreFormalArtifactBytes(metadata, variant)).toThrow("CORRUPT_ARTIFACT_STORAGE");
  });

  it("rejects inconsistent storage metadata or SHA-256", () => {
    const { metadata, rows } = readRows(Buffer.from("fixture"));
    for (const mutation of [
      { byteCount: 0 }, { byteCount: formalArtifactLimits.bytes + 1 }, { byteCount: 1.5 },
      { chunkCount: 2 }, { chunkCount: 97 }, { artifactSha256: "not-a-digest" }, { artifactSha256: "f".repeat(64) },
    ]) expect(() => restoreFormalArtifactBytes({ ...metadata, ...mutation }, rows)).toThrow("CORRUPT_ARTIFACT_STORAGE");
  });
});
