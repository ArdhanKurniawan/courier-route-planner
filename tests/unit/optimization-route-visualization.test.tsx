import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import * as L from "leaflet";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import OptimizationRouteVisualization from "@/components/optimization/optimization-route-visualization";
import {
  attemptId,
  attemptUuid,
  baseline,
  experimentId,
  frozenOptimizationFixture,
  hybrid,
} from "../fixtures/frozen-optimization";
import type { StoredExperimentAttempt } from "@/lib/validation/optimization-result";

const mocks = vi.hoisted(() => ({ replace: vi.fn() }));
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
  geometryUnavailable: "DISABLED",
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
