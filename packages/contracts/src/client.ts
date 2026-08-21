import type { ApiMethod, ApiPath } from "./generated-api.js";

export interface AmblaApiClient {
  request<M extends ApiMethod, T>(
    method: M,
    path: ApiPath<M>,
    init?: Omit<RequestInit, "method"> & { params?: Readonly<Record<string, string>> },
  ): Promise<T>;
}

export function createAmblaApiClient(options: {
  baseUrl: string;
  fetchImplementation?: typeof fetch;
}): AmblaApiClient {
  const fetchImplementation = options.fetchImplementation ?? fetch;
  return {
    async request(method, path, init) {
      const resolvedPath = Object.entries(init?.params ?? {}).reduce(
        (current, [name, value]) => current.replace(`:${name}`, encodeURIComponent(value)),
        path as string,
      );
      const { params: _params, ...requestInit } = init ?? {};
      const response = await fetchImplementation(new URL(resolvedPath, options.baseUrl), {
        ...requestInit,
        method,
      });
      if (!response.ok) {
        throw new Error(`AMBLA API request failed with ${String(response.status)}.`);
      }
      return (await response.json()) as never;
    },
  };
}
