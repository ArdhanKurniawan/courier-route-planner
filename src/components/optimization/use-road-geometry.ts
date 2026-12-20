"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { OptimizationVisualization } from "@/lib/validation/optimization-visualization";
import {
  isRoadGeometryCandidate,
  roadGeometryContract,
  roadGeometryResponse,
  roadProfile,
  roadProvider,
  type RoadGeometry,
  type RoadRouteKind,
} from "@/lib/validation/road-geometry";

type State =
  | { status: "idle" | "loading" }
  | { status: "unavailable"; reason: string }
  | { status: "ready"; data: RoadGeometry };

const messages: Record<string, string> = {
  DISABLED: "Geometri jalan belum diaktifkan.",
  RATE_LIMIT: "Batas permintaan provider tercapai.",
  WAYPOINT_LIMIT: "Provider tidak menerima jumlah waypoint rute ini.",
  UNREACHABLE: "Provider tidak menemukan lintasan yang mencakup semua titik.",
  TIMEOUT: "Pencarian geometri jalan melebihi batas waktu.",
  QUOTA_UNAVAILABLE: "Kuota atau izin percobaan untuk rute ini tidak tersedia.",
  INVALID_RESPONSE: "Geometri dari provider tidak dapat diverifikasi.",
};

export function useRoadGeometry(view: OptimizationVisualization, kind: RoadRouteKind) {
  const [entries, setEntries] = useState<ReadonlyMap<string, State>>(() => new Map());
  const pending = useRef(new Map<string, AbortController>());
  const activeScope = useRef<symbol | null>(null);
  const requested = useRef(new Set<string>());
  const {
    experimentId, attemptId, requestId, benchmarkCaseId, inputHash, distanceMatrixId, matrixHash,
  } = view;
  const key = JSON.stringify([
    experimentId, attemptId, requestId, benchmarkCaseId, inputHash, distanceMatrixId,
    matrixHash, view.routes[kind], roadProvider, roadProfile, roadGeometryContract,
  ]);
  const candidate = view.roadGeometryAvailable === true && isRoadGeometryCandidate(view);
  const state: State = (candidate ? entries.get(key) : undefined) ?? { status: "idle" };
  const scopeKey = `${kind}:${key}:${candidate}`;
  const scope = useMemo(() => Symbol(scopeKey), [scopeKey]);

  useLayoutEffect(() => {
    activeScope.current = candidate ? scope : null;
    return () => { activeScope.current = null; };
  }, [candidate, scope]);

  useLayoutEffect(() => {
    const requests = pending.current;
    return () => {
      for (const controller of requests.values()) controller.abort();
      requests.clear();
    };
  }, []);

  function save(value: State) {
    // FrozenMap is keyed to the immutable snapshot, so only the two tours
    // of this view can occupy the cache. Only validated, bounded data is kept.
    setEntries((previous) => new Map(previous).set(key, value));
  }

  async function load() {
    if (activeScope.current !== scope || requested.current.has(key)) return;
    requested.current.add(key);
    const controller = new AbortController();
    pending.current.set(key, controller);
    save({ status: "loading" });
    const timer = setTimeout(() => {
      if (pending.current.get(key) !== controller) return;
      save({ status: "unavailable", reason: "TIMEOUT" });
      controller.abort();
    }, 15_000);
    try {
      const response = await fetch(
        "/api/experiments/" + encodeURIComponent(experimentId) +
        "/attempts/" + encodeURIComponent(requestId) + "/road-geometry",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, benchmarkCaseId, inputHash, distanceMatrixId, matrixHash }),
          signal: controller.signal,
        },
      );
      const { data } = (response.ok ? await response.json() : {}) ?? {};
      if (controller.signal.aborted) return;
      const parsed = roadGeometryResponse.safeParse(data);
      if (parsed.success) save({ status: "ready", data: parsed.data });
      else save({ status: "unavailable", reason: data?.status === "unavailable" && typeof data.reason === "string"
        ? data.reason : response.status === 429 ? "RATE_LIMIT" : "INVALID_RESPONSE" });
    } catch {
      if (!controller.signal.aborted) save({ status: "unavailable", reason: "INVALID_RESPONSE" });
    } finally {
      clearTimeout(timer);
      pending.current.delete(key);
    }
  }

  return {
    candidate,
    state,
    load,
    cancel() {
      const controller = pending.current.get(key);
      if (!controller) return;
      controller.abort();
      save({ status: "unavailable", reason: "CANCELLED" });
    },
    explanation: state.status === "unavailable"
      ? (Object.hasOwn(messages, state.reason) ? messages[state.reason] :
        state.reason === "CANCELLED" ? "Pencarian geometri dibatalkan." : "Geometri jalan tidak tersedia.")
      : null,
  };
}
