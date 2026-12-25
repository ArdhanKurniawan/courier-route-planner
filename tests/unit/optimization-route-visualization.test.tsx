import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import * as L from "leaflet";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import OptimizationRouteVisualization from "@/components/optimization/optimization-route-visualization";
import { useRoadGeometry } from "@/components/optimization/use-road-geometry";
import { optimizationVisualization } from "@/lib/validation/optimization-visualization";
import {
  attemptId,
  attemptUuid,
  baseline,
  experimentId,
  frozenOptimizationFixture,
  hybrid,
} from "../fixtures/frozen-optimization";
import type { StoredExperimentAttempt } from "@/lib/validation/optimization-result";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => {
  const router = { replace: mocks.replace };
  return { useRouter: () => router };
});

const fixture = frozenOptimizationFixture();
const attempt = fixture.attempt;
const results = {
  experimentId,
  attemptId,
  requestId: attemptUuid,
  benchmarkCaseId: fixture.experiment.benchmarkCaseId,
  distanceMatrixId: fixture.experiment.distanceMatrixId,
  inputHash: fixture.experiment.inputHash,
  matrixHash: fixture.experiment.matrixHash,
  points: fixture.nodes,
  routes: { baseline, hybrid },
  geometryUnavailable: "DISABLED" as const,
};
const fetcher = vi.fn<typeof fetch>();
const path =
  "/api/experiments/" +
  experimentId +
  "/attempts/" +
  attemptUuid +
  "/visualization";
const initialSvg = L.Browser.svg;
const buttonName = "Tampilkan visualisasi rute";

beforeEach(() => {
  Object.defineProperty(L.Browser, "svg", { value: true });
  fetcher.mockReset();
  mocks.replace.mockClear();
  vi.stubGlobal("fetch", fetcher);
});

const onlineName = "Tampilkan peta jalan (online)";
const geometryName = "Tampilkan geometri jalan (online)";
const jr51 = {
  benchmarkCaseId: "180001", distanceMatrixId: "60001",
  inputHash: "662e0a2ae839ecff3e57da4676cbacc7c84f551746cca4f795ed358b7b4b29ba",
  matrixHash: "12c97e1a5115e3b7eefacd1731218089d56ab286d83cc764fdc03c33a02818a7",
};
const mockGeometry = {
  status: "ready", contract: "road-geometry/v1", provider: "just-routing", profile: "driving",
  generatedAt: "2026-12-17T00:00:00.000Z", routeDataVersion: null, matrixDataVersion: null,
  positions: [[-7, 110], [-7.015, 110.003], [-7, 110]],
};
const eligible = { eligible: true, version: 1 };
const permitResponse = () => Response.json({ data: { version: 1, permit: { ttlMs: 60_000, version: 1 } } });

async function openVisualization() {
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
  return screen.findByRole("region", { name: "Peta snapshot Depot dan Order" }, { timeout: 4_000 });
}

it.each([false, undefined, "unknown"])(
  "keeps JR51 offline when readback capability is %s",
  async (roadGeometryAvailable) => {
    fetcher.mockResolvedValueOnce(Response.json({
      data: { ...results, ...jr51, basemap: eligible, roadGeometryAvailable },
    }));
    render(<OptimizationRouteVisualization attempt={{ ...attempt, benchmarkCaseId: jr51.benchmarkCaseId }} />);
    await openVisualization();
    expect(screen.queryByRole("button", { name: geometryName })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: onlineName })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Hybrid NN + 2-Opt" }));
    expect(screen.getByText(/Ilustrasi urutan/)).toBeVisible();
    expect(fetcher).toHaveBeenCalledOnce();
  },
);

it("guards direct geometry handler calls after capability or attempt changes", async () => {
  const offline = optimizationVisualization.parse({ ...results, ...jr51 });
  const enabled = { ...offline, roadGeometryAvailable: true };
  const { result, rerender, unmount } = renderHook(
    (view) => useRoadGeometry(view, "baseline"), { initialProps: offline },
  );
  await act(() => result.current.load());
  expect(fetcher).not.toHaveBeenCalled();
  rerender(enabled);
  const oldHandler = result.current.load;
  rerender({ ...offline, attemptId: "11" });
  await act(() => oldHandler());
  await act(() => result.current.load());
  rerender(enabled);
  const unmountedHandler = result.current.load;
  unmount();
  await act(() => unmountedHandler());
  expect(fetcher).not.toHaveBeenCalled();
});

it("rejects a retained handler for a different tour, and cannot reuse an idle handler after completion", async () => {
  const view = optimizationVisualization.parse({
    ...results, ...jr51, roadGeometryAvailable: true,
    routes: { baseline, hybrid: baseline },
  });
  const { result, rerender } = renderHook(
    (kind: "baseline" | "hybrid") => useRoadGeometry(view, kind),
    { initialProps: "baseline" },
  );
  const baselineHandler = result.current.load;
  rerender("hybrid");
  await act(() => baselineHandler());
  expect(fetcher).not.toHaveBeenCalled();
  fetcher.mockResolvedValueOnce(Response.json({ data: mockGeometry }));
  const hybridHandler = result.current.load;
  await act(() => hybridHandler());
  await act(() => hybridHandler());
  expect(fetcher).toHaveBeenCalledOnce();
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string).kind).toBe("hybrid");
  rerender("baseline");
  expect(result.current.state.status).toBe("idle");
  fetcher.mockResolvedValueOnce(Response.json({ data: mockGeometry }));
  await act(() => result.current.load());
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string).kind).toBe("baseline");
});

it("requires a separate click per tour and reuses accepted geometry when toggling", async () => {
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, roadGeometryAvailable: true } }));
  render(<OptimizationRouteVisualization attempt={attempt} />);
  const line = vi.spyOn(L.Polyline.prototype, "onAdd");
  await openVisualization();
  expect(fetcher).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: onlineName })).not.toBeInTheDocument();
  fetcher.mockResolvedValueOnce(Response.json({ data: mockGeometry }));
  const geometryButton = screen.getByRole("button", { name: geometryName });
  act(() => { geometryButton.click(); geometryButton.click(); });
  expect(await screen.findByText(/Versi graf Route tidak dapat dibandingkan/)).toBeVisible();
  expect((line.mock.instances.at(-1) as L.Polyline).getLatLngs()).toEqual([
    mockGeometry.positions.map(([lat, lon]) => L.latLng(lat, lon)),
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Hybrid NN + 2-Opt" }));
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(screen.getByText(/Ilustrasi urutan/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Nearest Neighbor" }));
  expect(screen.getByText(/Versi graf Route tidak dapat dibandingkan/)).toBeVisible();
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[1][1]?.body).toBe(JSON.stringify({
    kind: "baseline", benchmarkCaseId: results.benchmarkCaseId, inputHash: results.inputHash,
    distanceMatrixId: results.distanceMatrixId, matrixHash: results.matrixHash,
  }));
});

it("aborts geometry on attempt change and ignores a late response", async () => {
  const current = { ...attempt, benchmarkCaseId: jr51.benchmarkCaseId };
  const { rerender } = render(<OptimizationRouteVisualization attempt={current} />);
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, ...jr51, roadGeometryAvailable: true } }));
  await openVisualization();
  let finish!: (response: Response) => void;
  fetcher.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  fireEvent.click(screen.getByRole("button", { name: geometryName }));
  const signal = fetcher.mock.calls[1][1]?.signal;
  rerender(<OptimizationRouteVisualization attempt={{ ...current, id: "11" }} />);
  expect(signal?.aborted).toBe(true);
  await act(async () => { finish(Response.json({ data: mockGeometry })); });
  expect(screen.queryByText(/Versi graf Route/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: buttonName })).toBeVisible();
});

it.each(["unknown", "denied"])(
  "keeps the online control hidden for %s",
  async (reason) => {
    const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd").mockImplementation(function (this: L.TileLayer) { return this; });
    fetcher.mockResolvedValueOnce(Response.json({ data: {
      ...results, ...(reason === "denied" ? { basemap: { version: 1, eligible: false } } : {}),
    } }));
    render(<OptimizationRouteVisualization attempt={attempt} />);
    await openVisualization();
    expect(screen.queryByRole("button", { name: onlineName })).not.toBeInTheDocument();
    expect(tiles).not.toHaveBeenCalled();
  },
);

it("requires explicit consent, keeps the route, attributes OSM, and falls back on tile error", async () => {
  // Do not create real tile images. Leaflet still mounts/removes the mocked layer.
  const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd").mockImplementation(function (this: L.TileLayer) { return this; });
  const remove = vi.spyOn(L.TileLayer.prototype, "onRemove").mockImplementation(function (this: L.TileLayer) { return this; });
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, basemap: eligible } }));
  render(<OptimizationRouteVisualization attempt={attempt} />);
  const map = await openVisualization();
  const button = screen.getByRole("button", { name: onlineName });
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(tiles).not.toHaveBeenCalled();
  fetcher.mockResolvedValueOnce(permitResponse());
  await act(async () => { fireEvent.click(button); });
  expect(button).toHaveAttribute("aria-pressed", "true");
  expect(tiles).toHaveBeenCalledOnce();
  const layer = tiles.mock.instances[0] as L.TileLayer;
  expect(layer.options.referrerPolicy).toBe("strict-origin");
  expect(layer.getAttribution?.()).toMatch(/OpenStreetMap.*contributors/);
  // Leaflet deduplicates shared attribution between the snapshot and tiles.
  expect(map.querySelector('a[href="https://www.openstreetmap.org/copyright"]')).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Hybrid NN + 2-Opt" }));
  expect(screen.getByRole("region", { name: "Peta snapshot Depot dan Order" })).toBe(map);
  expect(tiles).toHaveBeenCalledOnce();
  act(() => { layer.fire("tileerror"); });
  expect(remove).toHaveBeenCalledOnce();
  expect(screen.getByText(/Peta jalan tidak dapat dimuat/)).toBeVisible();
  expect(screen.getByRole("list", { name: "Urutan kunjungan pada peta" })).toBeVisible();
});

it("resets consent and removes the layer when the result changes", async () => {
  const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd").mockImplementation(function (this: L.TileLayer) { return this; });
  const remove = vi.spyOn(L.TileLayer.prototype, "onRemove").mockImplementation(function (this: L.TileLayer) { return this; });
  const { rerender } = render(<OptimizationRouteVisualization attempt={attempt} />);
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, basemap: eligible } }));
  await openVisualization();
  fetcher.mockResolvedValueOnce(permitResponse());
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: onlineName })); });
  const next = {
    ...attempt, id: "11", requestId: "11eecfa2-15c2-4aa0-8321-bebf49b03531",
  };
  rerender(<OptimizationRouteVisualization attempt={next} />);
  expect(remove).toHaveBeenCalledOnce();
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, attemptId: next.id, requestId: next.requestId, basemap: eligible } }));
  await openVisualization();
  expect(screen.getByRole("button", { name: onlineName })).toHaveAttribute("aria-pressed", "false");
  expect(tiles).toHaveBeenCalledOnce();
});

it("issues no tile after an elapsed permit even when the expiry timer has not fired", async () => {
  const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd").mockImplementation(function (this: L.TileLayer) { return this; });
  vi.spyOn(L.TileLayer.prototype, "onRemove").mockImplementation(function (this: L.TileLayer) { return this; });
  const create = vi.spyOn(L.TileLayer.prototype as unknown as { createTile: () => HTMLElement }, "createTile")
    .mockImplementation(() => document.createElement("img"));
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, basemap: eligible } }));
  const { unmount } = render(<OptimizationRouteVisualization attempt={attempt} />);
  await openVisualization();
  let wall = 1_000;
  vi.spyOn(Date, "now").mockImplementation(() => wall);
  fetcher.mockResolvedValueOnce(permitResponse());
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: onlineName })); });
  const layer = tiles.mock.instances[0] as unknown as { createTile: () => HTMLElement };
  expect(layer.createTile().tagName).toBe("IMG");
  wall = 61_000;
  expect(layer.createTile().tagName).toBe("DIV");
  wall = 2_000;
  expect(layer.createTile().tagName).toBe("DIV");
  expect(create).toHaveBeenCalledOnce();
  unmount();
});

it("rechecks on focus and falls offline when a newer decision invalidates consent", async () => {
  const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd").mockImplementation(function (this: L.TileLayer) { return this; });
  vi.spyOn(L.TileLayer.prototype, "onRemove").mockImplementation(function (this: L.TileLayer) { return this; });
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, basemap: eligible } }));
  render(<OptimizationRouteVisualization attempt={attempt} />);
  await openVisualization();
  fetcher.mockResolvedValueOnce(permitResponse());
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: onlineName })); });
  fetcher.mockResolvedValueOnce(Response.json({ data: { version: 2, permit: null } }));
  await act(async () => { fireEvent.focus(window); });
  expect(screen.getByText(/Peta jalan tidak dapat dimuat/)).toBeVisible();
  expect(tiles).toHaveBeenCalledOnce();
});

it.each([false, true])("falls back after eight seconds without retry (after prior load: %s)", async (afterLoad) => {
  const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd").mockImplementation(function (this: L.TileLayer) { return this; });
  const remove = vi.spyOn(L.TileLayer.prototype, "onRemove").mockImplementation(function (this: L.TileLayer) { return this; });
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, basemap: eligible } }));
  render(<OptimizationRouteVisualization attempt={attempt} />);
  await openVisualization();
  vi.useFakeTimers();
  try {
    const button = screen.getByRole("button", { name: onlineName });
    fetcher.mockResolvedValueOnce(permitResponse());
  await act(async () => { fireEvent.click(button); });
    expect(screen.getByText(/Memuat peta jalan/)).toBeVisible();
    if (afterLoad) {
      const layer = tiles.mock.instances[0] as L.TileLayer;
      act(() => { layer.fire("load"); });
      expect(screen.queryByText(/Memuat peta jalan/)).not.toBeInTheDocument();
      act(() => { layer.fire("loading"); });
    }
    act(() => vi.advanceTimersByTime(8_000));
    expect(screen.getByText(/Peta jalan tidak dapat dimuat/)).toBeVisible();
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(tiles).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.defineProperty(L.Browser, "svg", { value: initialSvg });
});

it("only loads on click, draws frozen numbered markers and switches the exact tours on one map", async () => {
  const tiles = vi.spyOn(L.TileLayer.prototype, "onAdd");
  const line = vi.spyOn(L.Polyline.prototype, "onAdd");
  fetcher.mockResolvedValueOnce(Response.json({ data: results }));
  render(<OptimizationRouteVisualization attempt={attempt} />);
  expect(fetcher).not.toHaveBeenCalled();
  const button = screen.getByRole("button", { name: buttonName });
  act(() => {
    button.click();
    button.click();
  });
  const depot = await screen.findByRole("button", { name: "Depot #2" });
  const order = screen.getByRole("button", { name: "Order #9007199254741100" });
  await waitFor(() => expect(order).toHaveTextContent(/^1$/));
  expect(depot).toHaveTextContent(/^D$/);
  expect(screen.getByText(/Ilustrasi urutan/)).toBeVisible();
  expect(screen.getByText(/Geometri jalan belum diaktifkan/)).toBeVisible();
  const nn = line.mock.instances.at(-1) as L.Polyline;
  expect(nn.getLatLngs()).toEqual([
    baseline.map((index) =>
      L.latLng(results.points[index].latitude, results.points[index].longitude),
    ),
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Hybrid NN + 2-Opt" }));
  await waitFor(() => expect(order).toHaveTextContent(/^3$/));
  expect(screen.getByRole("button", { name: "Depot #2" })).toBe(depot);
  expect(
    screen.getByRole("button", { name: "Hybrid NN + 2-Opt" }),
  ).toHaveAttribute("aria-pressed", "true");
  const improved = line.mock.instances.at(-1) as L.Polyline;
  expect(improved.getLatLngs()).toEqual([
    hybrid.map((index) =>
      L.latLng(results.points[index].latitude, results.points[index].longitude),
    ),
  ]);
  fireEvent.click(depot);
  expect(screen.queryByRole("link", { name: /edit/i })).not.toBeInTheDocument();
  expect(tiles).not.toHaveBeenCalled();
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(
    path,
    expect.objectContaining({ credentials: "same-origin", cache: "no-store" }),
  );
});

it("handles coincident points and explains unavailable legacy geometry", async () => {
  const same = frozenOptimizationFixture({ coincident: true });
  fetcher.mockResolvedValueOnce(
    Response.json({
      data: {
        ...results,
        points: same.nodes,
        geometryUnavailable: "PROVENANCE_UNAVAILABLE",
      },
    }),
  );
  render(<OptimizationRouteVisualization attempt={attempt} />);
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
  expect(
    await screen.findByText(/Provider matriks lama tidak dapat diverifikasi/),
  ).toBeVisible();
  expect(screen.getByText(/Titik yang berimpit/)).toBeVisible();
  expect(
    await screen.findByRole("list", { name: "Urutan kunjungan pada peta" }),
  ).toHaveTextContent("9007199254741102");
});

it("reports load failure and rejects a mismatched visualization", async () => {
  fetcher.mockResolvedValueOnce(
    Response.json({ data: { ...results, attemptId: "91" } }),
  );
  render(<OptimizationRouteVisualization attempt={attempt} />);
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /Visualisasi rute belum dapat dimuat/,
  );
  expect(
    screen.queryByRole("region", { name: "Peta snapshot Depot dan Order" }),
  ).not.toBeInTheDocument();
  fetcher.mockResolvedValueOnce(Response.json({ data: results }));
  fireEvent.click(
    screen.getByRole("button", { name: "Muat ulang visualisasi" }),
  );
  expect(
    await screen.findByRole("region", {
      name: "Peta snapshot Depot dan Order",
    }),
  ).toBeInTheDocument();
});

it.each([200, 401])(
  "suppresses a late %i response before committing a different result",
  async (status) => {
    let finish: (response: Response) => void = () => {};
    const observedAbort = vi.fn();
    function Result({ current }: { current: StoredExperimentAttempt }) {
      useLayoutEffect(() => {
        if (current.id === "11")
          observedAbort(fetcher.mock.calls[0][1]?.signal?.aborted);
      }, [current.id]);
      return <OptimizationRouteVisualization attempt={current} />;
    }
    fetcher.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    const { rerender } = render(<Result current={attempt} />);
    fireEvent.click(screen.getByRole("button", { name: buttonName }));
    expect(screen.getByRole("status")).toHaveTextContent(
      /Memuat snapshot rute/,
    );
    rerender(
      <Result
        current={{
          ...attempt,
          id: "11",
          requestId: "11eecfa2-15c2-4aa0-8321-bebf49b03531",
        }}
      />,
    );
    expect(observedAbort).toHaveBeenCalledWith(true);
    expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => finish(Response.json({ data: results }, { status })));
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: buttonName }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Peta snapshot Depot dan Order" }),
    ).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledOnce();
  },
);

it("never requests visualization for a failed attempt", () => {
  const failed: StoredExperimentAttempt = {
    ...attempt,
    status: "failed",
    metrics: null,
    routePoints: [],
    failureCode: "BENCHMARK_RUN_FAILED",
  };
  render(<OptimizationRouteVisualization attempt={failed} />);
  expect(
    screen.queryByRole("button", { name: buttonName }),
  ).not.toBeInTheDocument();
  expect(fetcher).not.toHaveBeenCalled();
});

it("loads bounded academic tiles without asking for another click", async () => {
  const prototype = L.TileLayer.prototype as unknown as { createTile: (coords: L.Coords, done: L.DoneCallback) => HTMLImageElement };
  const tile = vi.spyOn(prototype, "createTile");
  const bounds = { south: -9, west: 108, north: -5, east: 113 };
  fetcher.mockResolvedValueOnce(Response.json({ data: { ...results, academicBasemap: bounds } }))
    .mockResolvedValueOnce(permitResponse());
  try {
    render(<OptimizationRouteVisualization attempt={attempt} />);
    const map = await openVisualization();
    await waitFor(() => expect(tile).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: onlineName })).not.toBeInTheDocument();
    expect(map.querySelector("img.leaflet-tile")).toHaveAttribute("src", expect.stringContaining("https://tile.openstreetmap.org/"));
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([path, path + "?basemap=academic"]);
  } finally {
    tile.mockRestore();
  }
});

it("stops renewing an academic permit when the map leaves the reviewed scope", async () => {
  vi.useFakeTimers();
  const { useOnlineBasemap } = await import("@/components/optimization/use-online-basemap");
  fetcher.mockResolvedValueOnce(permitResponse());
  const hook = renderHook(({ active }) =>
    useOnlineBasemap(active ? path + "?basemap=academic" : path, active ? 1 : null, active),
    { initialProps: { active: true } },
  );
  try {
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    expect(hook.result.current.online).toBe(true);
    hook.rerender({ active: false });
    await act(async () => { await vi.advanceTimersByTimeAsync(65_000); });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(hook.result.current.canRequestTile()).toBe(false);
  } finally {
    hook.unmount();
    vi.useRealTimers();
  }
});
