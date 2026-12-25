"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BenchmarkResponseError,
  fetchBenchmark,
} from "@/components/benchmark-cases/benchmark-client";
import type { MapPosition } from "@/components/map/map-data";
import Button from "@/components/ui/button/Button";
import type { StoredExperimentAttempt } from "@/lib/validation/optimization-result";
import {
  optimizationVisualization,
  type OptimizationVisualization,
} from "@/lib/validation/optimization-visualization";
import { useOnlineBasemap } from "./use-online-basemap";
import { useRoadGeometry } from "./use-road-geometry";

const LeafletMap = dynamic(() => import("@/components/map/leaflet-map"), {
  ssr: false,
  loading: () => <p role="status">Memuat peta snapshot…</p>,
});
const detailClass = "text-sm text-gray-600 dark:text-gray-400";
const routeLabels = {
  baseline: "Nearest Neighbor",
  hybrid: "Hybrid NN + 2-Opt",
};
type RouteKind = keyof typeof routeLabels;
type SuccessfulAttempt = Extract<
  StoredExperimentAttempt,
  { status: "succeeded" }
>;

function FrozenMap({ view }: { view: OptimizationVisualization }) {
  const [kind, select] = useState<RouteKind>("baseline");
  const endpoint = "/api/experiments/" + encodeURIComponent(view.experimentId) +
    "/attempts/" + encodeURIComponent(view.requestId) + "/visualization?basemap=";
  const approved = view.basemap?.eligible === true;

  const privacyNote = useId();
  const geometryNote = useId();
  const roadGeometry = useRoadGeometry(view, kind);
  const road = roadGeometry.state.status === "ready" ? roadGeometry.state.data : null;
  const [straight, setStraight] = useState(false);
  const showingRoad = road !== null && !straight;
  const frozen = useMemo(() => {
    const [depot, ...orders] = view.points;
    return {
      depot: {
        id: depot.id,
        name: "#" + depot.id,
        address: null,
        position: [depot.latitude, depot.longitude] as MapPosition,
      },
      orders: orders.map(({ id, latitude, longitude }) => ({
        id,
        orderCode: "#" + id,
        customerName: "",
        address: null,
        position: [latitude, longitude] as MapPosition,
      })),
    };
  }, [view.points]);
  const tour = view.routes[kind].map((index) => view.points[index]);
  const positions: MapPosition[] = tour.map(({ latitude, longitude }) => [
    latitude,
    longitude,
  ]);
  const visitOrder = tour.slice(1, -1).map(({ id }) => id);
  const overlaps =
    new Set(
      view.points.map(({ latitude, longitude }) => latitude + "," + longitude),
    ).size < view.points.length;
  const reviewed = view.academicBasemap;
  const academicBasemap = reviewed && (!showingRoad || road.positions.every(([latitude, longitude]) =>
    latitude >= reviewed.south && latitude <= reviewed.north &&
    longitude >= reviewed.west && longitude <= reviewed.east)) ? reviewed : undefined;
  const basemap = useOnlineBasemap(endpoint + (academicBasemap ? "academic" : "permit"),
    academicBasemap ? 1 : (view.basemap?.eligible ? view.basemap.version : null),
    Boolean(academicBasemap));

  return (
    <>
      <div
        role="group"
        aria-label="Rute pada peta"
        className="flex flex-wrap gap-2"
      >
        {(["baseline", "hybrid"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={kind === option}
            onClick={() => select(option)}
            className="min-h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 focus-visible:outline-2 focus-visible:outline-focus-ring aria-pressed:border-brand-500 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:border-gray-700 dark:text-gray-300 dark:aria-pressed:bg-brand-950 dark:aria-pressed:text-brand-300"
          >
            {routeLabels[option]}
          </button>
        ))}
      </div>
      <p className={detailClass}>
        {!roadGeometry.candidate && (view.geometryUnavailable === "PROVENANCE_UNAVAILABLE"
          ? "Provider matriks lama tidak dapat diverifikasi."
          : "Geometri jalan belum diaktifkan.")}{" "}
        {showingRoad ? "Garis mengikuti geometri jalan yang tersedia. " :
          "Ilustrasi urutan memakai garis lurus antar titik snapshot. "}Jarak hasil
        tetap berasal dari matriks tersimpan.
      </p>
      {roadGeometry.candidate && (
        <div className="space-y-2">
          <p id={geometryNote} className={detailClass}>
            Geometri jalan meminta koordinat rute terpilih ke JustRouting.
            Dengan memilih tombol di bawah, Anda mengonfirmasi bahwa setiap titik rute ini
            adalah titik sintetis atau referensi jalan publik. Semua titik harus non-sensitif
            dan disetujui untuk dikirim ke JustRouting dalam penggunaan akademik nonkomersial.
            Pilihan ini terpisah dari basemap OpenStreetMap.
          </p>
          <button
            type="button"
            aria-describedby={geometryNote}
            aria-disabled={roadGeometry.state.status !== "idle"}
            className="admin-secondary-action aria-disabled:opacity-60"
            onClick={() => void roadGeometry.load()}
          >
            Tampilkan geometri jalan (online)
          </button>
          {roadGeometry.state.status === "loading" && (
            <>
              <p role="status" className={detailClass}>Memuat geometri jalan…</p>
              <button type="button" className="admin-secondary-action" onClick={roadGeometry.cancel}>
                Batalkan pencarian geometri
              </button>
            </>
          )}
          {roadGeometry.explanation && (
            <p role="status" className={detailClass}>
              {roadGeometry.explanation} Ilustrasi garis lurus tetap tersedia.
            </p>
          )}
          {road && (
            <>
              <button type="button" className="admin-secondary-action" onClick={() => setStraight(!straight)}>
                {straight ? "Tampilkan geometri tersimpan di tampilan ini" : "Tampilkan ilustrasi garis lurus"}
              </button>
              {showingRoad && (
                <p className={detailClass}>
                  JustRouting · driving · <time dateTime={road.generatedAt}>{road.generatedAt}</time>.{" "}
                  {road.routeDataVersion && road.matrixDataVersion
                    ? `Versi data Route ${road.routeDataVersion}, Matrix ${road.matrixDataVersion}.`
                    : "Versi graf Route tidak dapat dibandingkan dengan Matrix karena metadata versi tidak lengkap."}
                </p>
              )}
            </>
          )}
        </div>
      )}
      {academicBasemap && (
        <p className={detailClass}>
          Peta jalan OpenStreetMap dimuat otomatis dalam area yang ditinjau.
          OpenStreetMap dapat mengetahui area, tingkat zoom, alamat IP, dan asal situs.
        </p>
      )}
      {academicBasemap && basemap.status === "unavailable" && (
        <p role="status" className={detailClass}>
          Peta jalan tidak dapat dimuat. Ilustrasi dan daftar kunjungan tetap tersedia.
        </p>
      )}
      {approved && (
        <div className="space-y-2">
          <p id={privacyNote} className={detailClass}>
            Peta jalan memakai tile OpenStreetMap. Penyedia tile dapat mengetahui
            area yang Anda lihat, tingkat zoom, alamat IP, dan asal situs ini.
          </p>
          <button
            type="button"
            aria-describedby={privacyNote}
            aria-pressed={basemap.online}
            onClick={basemap.toggle}
            className="admin-secondary-action"
          >
            Tampilkan peta jalan (online)
          </button>
          {basemap.status === "loading" && (
            <p role="status" className={detailClass}>Memuat peta jalan…</p>
          )}
          {basemap.status === "unavailable" && (
            <p role="status" className={detailClass}>
              Peta jalan tidak dapat dimuat. Ilustrasi dan daftar kunjungan tetap tersedia.
            </p>
          )}
        </div>
      )}
      <LeafletMap
        frozen={frozen}
        routePositions={showingRoad ? road.positions : positions}
        visitOrder={visitOrder}
        academicBasemap={academicBasemap}
        onlineBasemap={basemap.online && (!view.academicBasemap || Boolean(academicBasemap))}
        canRequestBasemapTile={basemap.canRequestTile}
        onBasemapStatus={basemap.onTileStatus}
      />
      {overlaps && (
        <p className={detailClass}>
          Titik yang berimpit dapat bertumpuk di peta. Semua kunjungan tercantum
          di daftar.
        </p>
      )}
      <ol
        aria-label="Urutan kunjungan pada peta"
        className="flex flex-wrap gap-2 text-sm text-gray-700 dark:text-gray-300"
      >
        {tour.map((point, step) => (
          <li
            key={step}
            className="rounded-md border border-gray-200 px-2 py-1 dark:border-gray-700"
          >
            {point.kind === "depot"
              ? step === 0
                ? "D: Berangkat"
                : "D: Kembali"
              : step + ": Order #" + point.id}
          </li>
        ))}
      </ol>
    </>
  );
}

function matchesAttempt(
  view: OptimizationVisualization,
  attempt: SuccessfulAttempt,
) {
  if (
    view.experimentId !== attempt.experimentId ||
    view.attemptId !== attempt.id ||
    view.requestId !== attempt.requestId ||
    view.benchmarkCaseId !== attempt.benchmarkCaseId ||
    view.points.length !== attempt.metrics.customerCount + 1
  )
    return false;
  return (["baseline", "hybrid"] as const).every((kind) => {
    const nodes = attempt.routePoints.filter(
      (point) => point.routeKind === kind,
    );
    return (
      nodes.length === view.routes[kind].length &&
      nodes.every(
        (point, index) => point.nodeIndex === view.routes[kind][index],
      )
    );
  });
}

type LoadState =
  | { status: "idle" | "loading" | "error" }
  | { status: "ready"; data: OptimizationVisualization };

function AttemptVisualization({ attempt }: { attempt: SuccessfulAttempt }) {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ status: "idle" });
  const active = useRef<AbortController | null>(null);
  // Abort before a replacement result can be acted on, including a late 401.
  useLayoutEffect(() => () => active.current?.abort(), []);

  async function load() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState({ status: "loading" });
    try {
      const url =
        "/api/experiments/" +
        encodeURIComponent(attempt.experimentId) +
        "/attempts/" +
        encodeURIComponent(attempt.requestId) +
        "/visualization";
      const { data } = await fetchBenchmark<{ data: unknown }>(url, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const parsed = optimizationVisualization.safeParse(data);
      if (!parsed.success || !matchesAttempt(parsed.data, attempt))
        throw new Error("Unexpected visualization.");
      setState({ status: "ready", data: parsed.data });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof BenchmarkResponseError && error.status === 401)
        router.replace("/login");
      setState({ status: "error" });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return (
    <div
      className="space-y-3 border-t border-gray-200 pt-4 dark:border-gray-800"
      aria-busy={state.status === "loading"}
    >
      {state.status === "idle" && (
        <Button size="sm" variant="outline" onClick={() => void load()}>
          Tampilkan visualisasi rute
        </Button>
      )}
      {state.status === "loading" && (
        <p role="status" className={detailClass}>
          Memuat snapshot rute…
        </p>
      )}
      {state.status === "error" && (
        <>
          <p
            role="alert"
            className="text-sm text-error-600 dark:text-error-400"
          >
            Visualisasi rute belum dapat dimuat.
          </p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Muat ulang visualisasi
          </Button>
        </>
      )}
      {state.status === "ready" && (
        <FrozenMap
          // Consent and route selection belong to this immutable snapshot.
          key={JSON.stringify([
            state.data.benchmarkCaseId,
            state.data.inputHash,
            state.data.distanceMatrixId,
            state.data.matrixHash,
          ])}
          view={state.data}
        />
      )}
    </div>
  );
}

export default function OptimizationRouteVisualization({
  attempt,
}: {
  attempt: StoredExperimentAttempt;
}) {
  if (attempt.status !== "succeeded") return null;
  return (
    <AttemptVisualization
      key={attempt.experimentId + ":" + attempt.id + ":" + attempt.requestId}
      attempt={attempt}
    />
  );
}
