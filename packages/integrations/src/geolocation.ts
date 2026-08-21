import {
  assessCurrentPosition,
  createCurrentPositionContext,
  type CurrentPositionContext,
  type PositionAssessment,
} from "@ambla/domain";

export type LocationMode = "off" | "one-shot" | "moderate" | "active";

export type LocationPermission = "prompt" | "granted" | "denied" | "unavailable";

export interface GeolocationLike {
  clearWatch(id: number): void;
  getCurrentPosition(
    success: (position: GeolocationPositionLike) => void,
    error?: (error: { code: number; message: string }) => void,
    options?: { enableHighAccuracy?: boolean; maximumAge?: number; timeout?: number },
  ): void;
  watchPosition(
    success: (position: GeolocationPositionLike) => void,
    error?: (error: { code: number; message: string }) => void,
    options?: { enableHighAccuracy?: boolean; maximumAge?: number; timeout?: number },
  ): number;
}

export interface GeolocationPositionLike {
  readonly coords: {
    readonly accuracy: number;
    readonly heading: number | null;
    readonly latitude: number;
    readonly longitude: number;
    readonly speed: number | null;
  };
  readonly timestamp: number;
}

export interface LocationRead {
  readonly assessment: PositionAssessment;
  readonly context?: CurrentPositionContext;
  readonly permission: LocationPermission;
}

const MIN_SEND_INTERVAL_MS = 30_000;
const MIN_MOVE_METERS = 75;

export function createWebGeolocationAdapter(options: {
  clock?: { now(): Date };
  geolocation?: GeolocationLike;
  mode?: LocationMode;
}) {
  const clock = options.clock ?? { now: () => new Date() };
  let lastSentAt = 0;
  let lastContext: CurrentPositionContext | undefined;
  let watchId: number | undefined;
  const geolocation = options.geolocation;
  const mode = options.mode ?? "one-shot";

  return {
    permission(): LocationPermission {
      if (!geolocation) {
        return "unavailable";
      }
      return "prompt";
    },

    async readOneShot(input?: {
      next?: { latitude: number; longitude: number; name: string };
    }): Promise<LocationRead> {
      if (!geolocation) {
        return {
          assessment: { mayInferDelay: false, usability: "unusable" },
          permission: "unavailable",
        };
      }
      try {
        const position = await getCurrent(geolocation);
        const context = toContext(position);
        lastContext = context;
        lastSentAt = clock.now().getTime();
        return {
          assessment: assessCurrentPosition(context, clock.now(), input),
          context,
          permission: "granted",
        };
      } catch (error) {
        const denied = isDenied(error);
        return {
          assessment: { mayInferDelay: false, usability: "unusable" },
          permission: denied ? "denied" : "unavailable",
        };
      }
    },

    shouldSend(context: CurrentPositionContext): boolean {
      const now = clock.now().getTime();
      if (now - lastSentAt < MIN_SEND_INTERVAL_MS) {
        return false;
      }
      if (!lastContext) {
        return true;
      }
      const moved = displacementMeters(lastContext, context);
      return moved >= MIN_MOVE_METERS;
    },

    stop(): void {
      if (geolocation && watchId !== undefined) {
        geolocation.clearWatch(watchId);
      }
      watchId = undefined;
      lastContext = undefined;
      void mode;
    },
  };
}

function getCurrent(geolocation: GeolocationLike): Promise<GeolocationPositionLike> {
  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      maximumAge: 30_000,
      timeout: 8_000,
    });
  });
}

function toContext(position: GeolocationPositionLike): CurrentPositionContext {
  return createCurrentPositionContext({
    accuracyMeters: position.coords.accuracy,
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    observedAt: new Date(position.timestamp),
    ...(position.coords.heading === null ? {} : { heading: position.coords.heading }),
    ...(position.coords.speed === null ? {} : { speed: position.coords.speed }),
  });
}

function isDenied(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === 1);
}

function displacementMeters(from: CurrentPositionContext, to: CurrentPositionContext): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earth = 6371000;
  const dLat = toRad(to.latitude - from.latitude);
  const dLng = toRad(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.latitude)) * Math.cos(toRad(to.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.sqrt(a));
}
