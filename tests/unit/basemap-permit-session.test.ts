import { describe, expect, it } from "vitest";
import { createBasemapPermitSession } from "@/components/optimization/basemap-permit-session";

describe("view-scoped basemap permit", () => {
  it("starts closed and discards stale responses after invalidation", () => {
    const session = createBasemapPermitSession();
    expect(session.canRequest(0, 1_000)).toBe(false);
    const request = session.begin(0, 1_000);
    session.clear();
    expect(session.accept(request, { ttlMs: 60_000, version: 1 }, 100, 1_100)).toBe(false);
    expect(session.canRequest(100, 1_100)).toBe(false);
  });

  it("remains closed if the wall clock moves back after a throttled expiry check", () => {
    const session = createBasemapPermitSession();
    const request = session.begin(0, 1_000);
    expect(session.accept(request, { ttlMs: 60_000, version: 1 }, 100, 1_100)).toBe(true);
    expect(session.canRequest(100, 61_000)).toBe(false);
    expect(session.canRequest(101, 1_101)).toBe(false);
  });

  it("suspends tile creation during revalidation and ignores the older request", () => {
    const session = createBasemapPermitSession();
    const old = session.begin(0, 1_000);
    expect(session.accept(old, { ttlMs: 60_000, version: 1 }, 100, 1_100)).toBe(true);
    const next = session.begin(120, 1_120);
    expect(session.canRequest(121, 1_121)).toBe(false);
    expect(session.accept(old, { ttlMs: 60_000, version: 1 }, 122, 1_122)).toBe(false);
    expect(session.accept(next, { ttlMs: 0, version: 2 }, 123, 1_123)).toBe(false);
    expect(session.canRequest(124, 1_124)).toBe(false);
  });
});
