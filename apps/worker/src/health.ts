import { createServer, type Server } from "node:http";

export interface WorkerHealthServer {
  readonly close: () => Promise<void>;
  readonly port: number;
}

export interface WorkerHealthResponse {
  readonly body: Record<string, unknown>;
  readonly status: number;
}

export async function startWorkerHealthServer(options: {
  readonly check: (correlation?: { operationId?: string; requestId?: string }) => Promise<void>;
  readonly host: string;
  readonly port: number;
}): Promise<WorkerHealthServer> {
  const server = createServer((request, response) => {
    const path = (request.url ?? "/").split("?")[0] ?? "/";
    void workerHealthResponse(path, options.check).then((result) => {
      json(response, result.status, result.body);
    });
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

export async function workerHealthResponse(
  path: string,
  check: (correlation?: { operationId?: string; requestId?: string }) => Promise<void>,
): Promise<WorkerHealthResponse> {
  if (path === "/health/live") {
    return { body: { service: "ambla-worker", status: "ok" }, status: 200 };
  }
  if (path === "/health/ready") {
    try {
      await check();
      return { body: { checks: { database: "ok" }, status: "ok" }, status: 200 };
    } catch {
      return {
        body: { checks: { database: "failed" }, status: "unavailable" },
        status: 503,
      };
    }
  }
  return { body: { status: "not_found" }, status: 404 };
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
