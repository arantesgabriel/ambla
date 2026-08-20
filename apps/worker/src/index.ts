export const workerRuntime = {
  service: "ambla-worker",
  status: "ready",
} as const;

console.info(JSON.stringify(workerRuntime));
