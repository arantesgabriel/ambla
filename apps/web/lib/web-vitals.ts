export type CoreWebVitalName = "CLS" | "INP" | "LCP";

export interface CoreWebVital {
  readonly name: CoreWebVitalName;
  readonly value: number;
}

export interface CoreWebVitalTargets {
  readonly CLS: number;
  readonly INP: number;
  readonly LCP: number;
}

export const CORE_WEB_VITAL_TARGETS: CoreWebVitalTargets = {
  CLS: 0.1,
  INP: 200,
  LCP: 2500,
};

const latest: Partial<Record<CoreWebVitalName, number>> = {};

export function recordCoreWebVital(metric: CoreWebVital): void {
  latest[metric.name] = metric.value;
}

export function latestCoreWebVitals(): Partial<Record<CoreWebVitalName, number>> {
  return { ...latest };
}

export function withinCoreWebVitalTarget(metric: CoreWebVital): boolean {
  return metric.value <= CORE_WEB_VITAL_TARGETS[metric.name];
}

export function observeCoreWebVitals(
  report: (metric: CoreWebVital) => void,
  Observer: typeof PerformanceObserver | undefined = globalThis.PerformanceObserver,
): () => void {
  if (typeof Observer !== "function") {
    return () => undefined;
  }

  const observers: PerformanceObserver[] = [];

  function observe(type: string, handle: (entry: PerformanceEntry) => void): void {
    try {
      const observer = new Observer((list) => {
        for (const entry of list.getEntries()) {
          handle(entry);
        }
      });
      observer.observe({ buffered: true, type } as PerformanceObserverInit);
      observers.push(observer);
    } catch {
      // Browsers without a given entry type must not break the Trip.
    }
  }

  observe("largest-contentful-paint", (entry) => {
    report({ name: "LCP", value: entry.startTime });
  });
  observe("event", (entry) => {
    const duration = "duration" in entry && typeof entry.duration === "number" ? entry.duration : 0;
    report({ name: "INP", value: duration });
  });
  observe("layout-shift", (entry) => {
    const shifted = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
    if (shifted.hadRecentInput) {
      return;
    }
    report({ name: "CLS", value: typeof shifted.value === "number" ? shifted.value : 0 });
  });

  return () => {
    for (const observer of observers) {
      observer.disconnect();
    }
  };
}
