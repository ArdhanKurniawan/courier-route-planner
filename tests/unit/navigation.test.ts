import { describe, expect, it } from "vitest";
import { navigationGroups } from "@/config/navigation";

const domainRoutes = [
  "/depots",
  "/orders",
  "/scenarios",
  "/dummy-generator",
  "/map",
  "/optimization",
  "/experiments",
  "/results",
  "/benchmark-cases",
];

describe("route planner navigation", () => {
  it("exposes the dashboard, system info, and implemented MVP routes", () => {
    const hrefs = navigationGroups.flatMap((group) =>
      group.items.map((item) => item.href),
    );

    expect([...hrefs].sort()).toEqual(["/", "/about", ...domainRoutes].sort());
  });

  it("uses non-empty, root-absolute, unique hrefs", () => {
    const hrefs = navigationGroups.flatMap((group) =>
      group.items.map((item) => item.href),
    );

    for (const href of hrefs) {
      expect(href.trim()).not.toBe("");
      expect(href).toMatch(/^\//);
    }
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
