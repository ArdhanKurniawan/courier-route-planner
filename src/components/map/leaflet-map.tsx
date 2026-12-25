"use client";

import * as L from "leaflet";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { MapPosition, ScenarioMapData } from "./map-data";
import type { DummyPreview } from "@/lib/validation/dummy-preview";
import { localMapDemoId } from "@/lib/validation/map-road-route";

import { reviewedTileBounds, xyzTileBounds, type AcademicBounds } from "@/domain/academic-basemap";

const frozenBasemapTimeoutMs = 8_000;
type BasemapStatus = "ready" | "unavailable";
const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const attribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const icons = {
  depot: L.divIcon({
    className:
      "rounded-md border-2 border-white bg-blue-700 font-bold text-white shadow-md",
    html: '<span class="grid h-full place-items-center" aria-hidden="true">D</span>',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  }),
  order: L.divIcon({
    className:
      "rounded-full border-2 border-white bg-teal-700 font-bold text-white shadow-md",
    html: '<span data-order-marker-label class="grid h-full place-items-center tabular-nums" aria-hidden="true">O</span>',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  }),
  preview: L.divIcon({
    className:
      "rounded-full border-2 border-white bg-violet-700 font-bold text-white shadow-md",
    html: '<span class="grid h-full place-items-center" aria-hidden="true">P</span>',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  }),
};

function addMarker(
  map: L.Map,
  position: MapPosition,
  kind: keyof typeof icons,
  label: string,
  lines: (string | null)[],
  editHref?: string,
) {
  const popup = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = label;
  popup.append(heading);
  for (const line of lines) {
    if (!line) continue;
    const detail = document.createElement("div");
    detail.textContent = line;
    popup.append(detail);
  }
  const focusTarget = editHref ? document.createElement("a") : popup;
  if (editHref && focusTarget instanceof HTMLAnchorElement) {
    focusTarget.href = editHref;
    focusTarget.className =
      "mt-2 inline-flex min-h-11 items-center font-semibold underline";
    focusTarget.textContent = kind === "depot" ? "Edit Depot" : "Edit Order";
    popup.append(focusTarget);
  } else {
    popup.tabIndex = -1;
  }
  const marker = L.marker(position, {
    icon: icons[kind],
    title: label,
    alt: label,
  });
  marker.once("add", () => {
    const icon = marker.getElement();
    if (!icon) return;
    icon.setAttribute("aria-label", label);
    icon.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      marker.openPopup();
      focusTarget.focus();
    });
    focusTarget.addEventListener("keydown", (event) => {
      if (!(event instanceof KeyboardEvent) || event.key !== "Escape") return;
      event.stopPropagation();
      marker.closePopup();
      icon.focus();
    });
  });
  return marker.bindPopup(popup).addTo(map);
}

type SnapshotLocations = Pick<ScenarioMapData, "depot" | "orders">;
type MapProps =
  | {
      data: ScenarioMapData;
      preview?: never;
      frozen?: never;
      onlineBasemap?: never;
      onBasemapStatus?: never;
      routePositions?: MapPosition[];
      visitOrder?: readonly string[];
    }
  | {
      preview: DummyPreview;
      data?: never;
      frozen?: never;
      onlineBasemap?: never;
      onBasemapStatus?: never;
      routePositions?: never;
      visitOrder?: never;
    }
  | {
      frozen: SnapshotLocations;
      onlineBasemap?: boolean;
      academicBasemap?: AcademicBounds;
      canRequestBasemapTile?: () => boolean;
      onBasemapStatus?: (status: BasemapStatus) => void;
      data?: never;
      preview?: never;
      routePositions: MapPosition[];
      visitOrder: readonly string[];
    };

function drawPreview(map: L.Map, preview: DummyPreview): MapPosition[] {
  const depot: MapPosition = [preview.depot.latitude, preview.depot.longitude];
  addMarker(map, depot, "depot", `Depot ${preview.depot.name}`, [
    depot.join(", "),
  ]);
  const points = preview.points.map(({ latitude, longitude }, index) => {
    // Plot the nearest wrapped longitude so fitBounds stays local at ±180°.
    const offset = ((longitude - depot[1] + 540) % 360) - 180;
    const point: MapPosition = [latitude, depot[1] + offset];
    addMarker(map, point, "preview", `Titik preview ${index + 1}`, [
      `${latitude}, ${longitude}`,
    ]);
    return point;
  });
  return [depot, ...points];
}

function inDepotWorld(
  position: MapPosition,
  depotLongitude: number | undefined,
): MapPosition {
  if (depotLongitude === undefined) return position;
  const [latitude, longitude] = position;
  const offset = longitude - depotLongitude;
  if (offset >= 180) return [latitude, longitude - 360];
  if (offset < -180) return [latitude, longitude + 360];
  return position;
}

function routeInDepotWorld(
  positions: MapPosition[],
  depotLongitude: number,
): MapPosition[][] {
  const lines: MapPosition[][] = [[]];
  for (const position of positions) {
    const next = inDepotWorld(position, depotLongitude);
    const line = lines[lines.length - 1];
    const previous = line.at(-1);
    const gap = previous ? next[1] - previous[1] : 0;
    if (previous && Math.abs(gap) > 180) {
      // Continue the short connection on the opposite edge of this world copy.
      const direction = gap < 0 ? 1 : -1;
      const boundary = direction * 180;
      const exit = depotLongitude + boundary;
      const enter = depotLongitude - boundary;
      const unwrappedNext = next[1] + direction * 360;
      const fraction = (exit - previous[1]) / (unwrappedNext - previous[1]);
      const latitude = previous[0] + fraction * (next[0] - previous[0]);
      line.push([latitude, exit]);
      lines.push([[latitude, enter], next]);
    } else {
      line.push(next);
    }
  }
  return lines;
}

function drawLocations(
  map: L.Map,
  data: SnapshotLocations,
  orderMarkers: Map<string, L.Marker>,
  scenarioId?: string,
): MapPosition[] {
  const positions: MapPosition[] = [];
  const { depot, orders } = data;
  const editQuery = scenarioId && scenarioId !== localMapDemoId
    ? `?scenarioId=${scenarioId}&edit=` : null;
  if (depot.position) {
    positions.push(depot.position);
    addMarker(
      map,
      depot.position,
      "depot",
      `Depot ${depot.name}`,
      [depot.address, depot.position.join(", ")],
      editQuery ? `/depots${editQuery}${depot.id}` : undefined,
    );
  }
  for (const order of orders) {
    if (!order.position) continue;
    const position = inDepotWorld(order.position, depot.position?.[1]);
    positions.push(position);
    const marker = addMarker(
      map,
      position,
      "order",
      `Order ${order.orderCode}`,
      [order.customerName, order.address, order.position.join(", ")],
      editQuery ? `/orders${editQuery}${order.id}` : undefined,
    );
    orderMarkers.set(order.id, marker);
  }
  return positions;
}

export default function LeafletMap({
  data,
  frozen,
  preview,
  routePositions,
  visitOrder,
  onlineBasemap,
  onBasemapStatus,
  ...rest
}: MapProps) {
  const academicBasemap = "academicBasemap" in rest ? rest.academicBasemap : undefined;
  const canRequestBasemapTile = "canRequestBasemapTile" in rest ? rest.canRequestBasemapTile : undefined;
  const container = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const orderMarkers = useRef<Map<string, L.Marker> | null>(null);
  const [tileFailed, setTileFailed] = useState(false);
  const locations = data ?? frozen;
  const scenarioId = data?.scenarioId;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const map = L.map(element, {
      maxZoom: 19,
      scrollWheelZoom: false,
    });
    mapInstance.current = map;
    const markers = new Map<string, L.Marker>();
    orderMarkers.current = markers;
    const positions = preview
      ? drawPreview(map, preview)
      : locations
        ? drawLocations(map, locations, markers, scenarioId)
        : [];

    const coincident =
      frozen && positions.length > 0 &&
      positions.every(([latitude, longitude]) =>
        latitude === positions[0][0] && longitude === positions[0][1],
      );
    if (positions.length === 1 || coincident) map.setView(positions[0], 14);
    else if (positions.length > 1)
      map.fitBounds(L.latLngBounds(positions), {
        padding: [24, 24],
        maxZoom: 15,
      });
    const tiles = frozen ? null : L.tileLayer(tileUrl, { attribution, maxZoom: 19 });
    const onTileError = () => setTileFailed(true);
    if (tiles) tiles.on("tileerror", onTileError).addTo(map);
    else map.attributionControl?.addAttribution(attribution);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() =>
            map.invalidateSize({ debounceMoveend: true }),
          );
    resizeObserver?.observe(element);

    return () => {
      mapInstance.current = null;
      orderMarkers.current = null;
      resizeObserver?.disconnect();
      tiles?.off("tileerror", onTileError);
      map.remove();
    };
  }, [locations, scenarioId, frozen, preview]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !frozen?.depot.position || !onlineBasemap || !canRequestBasemapTile) return;

    // An opted-in frozen map owns its tile layer separately from markers and
    // lines, so switching between NN and Hybrid does not restart tile loading.
    class PermittedTileLayer extends L.TileLayer {
      protected createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
        if (academicBasemap) {
          const bounds = xyzTileBounds(coords.x, coords.y, coords.z);
          if (canRequestBasemapTile?.() && bounds && reviewedTileBounds(academicBasemap, bounds))
            return super.createTile(coords, done);
        } else if (canRequestBasemapTile?.()) return super.createTile(coords, done);
        const placeholder = document.createElement("div");
        if (typeof done === "function") setTimeout(() => done(undefined, placeholder), 0);
        return placeholder;
      }
    }
    const layer = new PermittedTileLayer(tileUrl, {
      attribution,
      maxZoom: 19,
      keepBuffer: 0,
      noWrap: true,
      referrerPolicy: "strict-origin",
    });
    let failed = false;
    let timeout: number | undefined;
    function loading() {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(unavailable, frozenBasemapTimeoutMs);
    }
    function unavailable() {
      if (failed) return;
      failed = true;
      window.clearTimeout(timeout);
      layer.remove();
      onBasemapStatus?.("unavailable");
    }
    function loaded() {
      window.clearTimeout(timeout);
      if (!failed) onBasemapStatus?.("ready");
    }
    loading();
    layer.on("loading", loading).on("load", loaded).on("tileerror", unavailable).addTo(map);
    return () => {
      window.clearTimeout(timeout);
      layer.off("loading", loading).off("load", loaded).off("tileerror", unavailable).remove();
    };
  }, [frozen, onlineBasemap, onBasemapStatus, canRequestBasemapTile, academicBasemap]);

  useEffect(() => {
    if (!locations || !orderMarkers.current) return;
    const numbers = new Map<string, number>(
      visitOrder?.map((id, index) => [id, index + 1]),
    );
    for (const [id, marker] of orderMarkers.current) {
      const icon = marker.getElement();
      const label = icon?.querySelector("[data-order-marker-label]");
      if (!icon || !label) continue;
      const number = numbers.get(id);
      // Update the existing icon so keyboard handlers and open popups stay attached.
      label.textContent = number?.toString() ?? "O";
      if (number === undefined) icon.removeAttribute("aria-description");
      else icon.setAttribute("aria-description", `Kunjungan ke-${number}`);
    }
  }, [locations, scenarioId, visitOrder]);

  useEffect(() => {
    const map = mapInstance.current;
    const depotLongitude = locations?.depot.position?.[1];
    if (!map || !routePositions || depotLongitude === undefined) return;
    const route = L.polyline(routeInDepotWorld(routePositions, depotLongitude), {
      color: "#7c3aed",
      weight: 4,
      dashArray: "8 6",
      interactive: false,
    }).addTo(map);
    return () => {
      route.remove();
    };
  }, [locations, scenarioId, preview, routePositions]);

  return (
    <div className="space-y-2">
      <div
        ref={container}
        role="region"
        aria-label={
          preview
            ? "Peta preview Depot dan titik dummy"
            : frozen
              ? "Peta snapshot Depot dan Order"
              : "Peta Depot dan Order"
        }
        className="relative isolate z-0 h-[26rem] overflow-hidden rounded-xl border border-gray-200 sm:h-[30rem] xl:h-[34rem] dark:border-gray-800"
      />
      {!frozen && tileFailed && (
        <p
          role="status"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Sebagian tile peta gagal dimuat.{" "}
          {preview
            ? "Daftar koordinat tetap tersedia."
            : "Daftar Order tetap tersedia."}
        </p>
      )}
    </div>
  );
}
