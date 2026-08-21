import { createServer, type Server } from "node:http";

export interface WorkerHealthServer {
  readonly close: () => Promise<void>;
  readonly port: number;
}

export async function startWorkerHealthServer(options: {
  readonly check: (correlation?: { operationId?: string; requestId?: string }) => Promise<void>;
  readonly host: string;
  readonly port: number;
}): Promise<WorkerHealthServer> {
  const server = createServer((request, response) => {
    const path = (request.url ?? "/").split("?")[0] ?? "/";
    void respond(path, options.check, response);
  });

  await listen(server, options.host, options.port);
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : options.port;

  return {
    port,
    close() {
      return new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}

async function respond(
  path: string,
  check: (correlation?: { operationId?: string; requestId?: string }) => Promise<void>,
  response: import("node:http").ServerResponse,
): Promise<void> {
  if (path === "/health/live") {
    json(response, 200, { service: "ambla-worker", status: "ok" });
    return;
  }
  if (path === "/health/ready") {
    try {
      await check();
      json(response, 200, { checks: { database: "ok" }, status: "ok" });
    } catch {
      json(response, 503, { checks: { database: "failed" }, status: "unavailable" });
    }
    return;
  }
  json(response, 404, { status: "not_found" });
}

function json(
  response: import("node:http").ServerResponse,
  status: number,
  body: Record<string, unknown>,
): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

function listen(server: Server, host: string, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });
}
