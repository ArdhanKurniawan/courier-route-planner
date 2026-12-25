"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createBasemapPermitSession } from "./basemap-permit-session";
import { fetchBenchmark } from "@/components/benchmark-cases/benchmark-client";
import { basemapPermitResponse } from "@/domain/basemap-policy";

export function useOnlineBasemap(endpoint: string, eligibleVersion: number | null, automatic = false) {
  const eligible = eligibleVersion !== null && eligibleVersion > 0;
  const [status, setStatus] = useState<"offline" | "loading" | "ready" | "unavailable">("offline");
  const [online, setOnline] = useState(false);
  const session = useRef(createBasemapPermitSession());
  const request = useRef<AbortController | null>(null);
  const optedIn = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const invalidate = useCallback(() => {
    session.current.clear();
    request.current?.abort();
    request.current = null;
    clearTimeout(timer.current);
  }, []);
  const stop = useCallback((failed = false) => {
    optedIn.current = false;
    invalidate();
    setOnline(false);
    setStatus(failed ? "unavailable" : "offline");
  }, [invalidate]);

  const revalidate = useCallback(async function requestPermit() {
    if (!eligible || !optedIn.current || document.visibilityState === "hidden") return;
    invalidate();
    setOnline(false);
    setStatus("loading");
    const controller = new AbortController();
    request.current = controller;
    const clock = session.current.begin(performance.now(), Date.now());
    // Bound the request as well as the permit so a slow response cannot restart tiles late.
    timer.current = setTimeout(() => stop(true), 8_000);
    try {
      const { data } = await fetchBenchmark<{ data: { version?: unknown; permit: unknown } }>(
        endpoint, { signal: controller.signal },
      );
      if (controller.signal.aborted || request.current !== controller) return;
      clearTimeout(timer.current);
      const permit = basemapPermitResponse.safeParse(data?.permit);
      if (data?.version !== eligibleVersion || !permit.success || permit.data.version !== eligibleVersion ||
        !session.current.accept(clock, permit.data, performance.now(), Date.now())) {
        stop(true);
        return;
      }
      setOnline(true);
      timer.current = setTimeout(() => { if (automatic) void requestPermit(); else stop(); }, Math.max(0, session.current.remainingMs));
    } catch {
      if (!controller.signal.aborted && request.current === controller) stop(true);
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [automatic, eligible, eligibleVersion, endpoint, invalidate, stop]);

  useLayoutEffect(() => {
    return () => {
      optedIn.current = false;
      invalidate();
    };
  }, [automatic, eligibleVersion, endpoint, invalidate]);

  useEffect(() => {
    if (automatic && eligible) {
      optedIn.current = true;
      void revalidate();
    }
    const resume = () => { if (!request.current) void revalidate(); };
    const pageShow = () => {
      invalidate();
      setOnline(false);
      void revalidate();
    };
    const suspend = () => {
      invalidate();
      setOnline(false);
      setStatus("offline");
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") suspend();
      else resume();
    };
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", pageShow);
    window.addEventListener("pagehide", suspend);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", pageShow);
      window.removeEventListener("pagehide", suspend);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [automatic, eligible, invalidate, revalidate]);

  return {
    online,
    status,
    canRequestTile: useCallback(() =>
      document.visibilityState !== "hidden" && session.current.canRequest(performance.now(), Date.now()), []),
    onTileStatus: useCallback((next: "ready" | "unavailable") => {
      if (next === "unavailable") stop(true);
      else setStatus(next);
    }, [stop]),
    toggle() {
      if (optedIn.current) stop();
      else if (eligible) {
        optedIn.current = true;
        void revalidate();
      }
    },
  };
}
