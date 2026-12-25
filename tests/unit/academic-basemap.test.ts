import { describe, expect, it } from "vitest";
import {
  academicBasemapEvidence,
  reviewedTileBounds,
  verifyAcademicBasemap,
} from "@/domain/academic-basemap";

const source = {
  version: "public-roads-1",
  bounds: { south: -8, west: 109, north: -6, east: 111 },
  points: [
    { latitude: -7, longitude: 110, kind: "depot" },
    { latitude: -7.1, longitude: 110.1, kind: "order" },
  ],
};

const snapshot = {
  inputHash: "a".repeat(64),
  nodes: source.points.map((point) => ({ ...point, address: null })),
};

describe("academic basemap", () => {
  it("requires a reviewed source, every point and a matching snapshot hash", () => {
    const catalog = JSON.stringify([source]);
    const evidence = academicBasemapEvidence(catalog, snapshot);
    expect(evidence).toEqual({ version: source.version, inputHash: snapshot.inputHash, bounds: source.bounds });
    expect(verifyAcademicBasemap(catalog, snapshot, evidence)).toEqual(source.bounds);
    expect(verifyAcademicBasemap(catalog, { ...snapshot, inputHash: "b".repeat(64) }, evidence)).toBeNull();
    expect(verifyAcademicBasemap(catalog, snapshot, undefined)).toBeNull();
    expect(academicBasemapEvidence(catalog, { ...snapshot, nodes: snapshot.nodes.slice(1) })).toBeNull();
    expect(academicBasemapEvidence(catalog, {
      ...snapshot,
      nodes: [{ ...snapshot.nodes[0], longitude: 110.01 }, snapshot.nodes[1]],
    })).toBeNull();
    expect(academicBasemapEvidence(catalog, {
      ...snapshot,
      nodes: [{ ...snapshot.nodes[0], address: "private address" }, snapshot.nodes[1]],
    })).toBeNull();
    expect(academicBasemapEvidence(JSON.stringify([source, source]), snapshot)).toBeNull();
  });

  it("requires the entire tile to be within reviewed bounds", () => {
    expect(reviewedTileBounds(source.bounds, { south: -7, west: 110, north: -6.9, east: 110.1 })).toBe(true);
    expect(reviewedTileBounds(source.bounds, { south: -7, west: 110, north: -5.9, east: 110.1 })).toBe(false);
  });
});
