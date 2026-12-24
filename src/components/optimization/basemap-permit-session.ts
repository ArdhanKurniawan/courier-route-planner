import { canRequestBasemapTile, readBasemapPermit, type BasemapPermit } from "@/domain/basemap-policy";

type RequestClock = Readonly<{ monotonic: number; wall: number }>;

export function createBasemapPermitSession() {
  let pending: RequestClock | null = null;
  let permit: BasemapPermit | null = null;

  const clear = () => {
    pending = null;
    permit = null;
  };

  return {
    begin(monotonic: number, wall: number) {
      clear();
      pending = { monotonic, wall };
      return pending;
    },
    accept(request: RequestClock, value: unknown, monotonic: number, wall: number) {
      if (request !== pending) return false;
      pending = null;
      permit = readBasemapPermit(value, request.monotonic, monotonic, request.wall, wall);
      return permit !== null;
    },
    canRequest(monotonic: number, wall: number) {
      if (!canRequestBasemapTile(permit, monotonic, wall)) {
        permit = null;
        return false;
      }
      return true;
    },
    get remainingMs() {
      return permit ? Math.min(permit.deadlineMs - performance.now(), permit.wallDeadlineMs - Date.now()) : 0;
    },
    clear,
  };
}
