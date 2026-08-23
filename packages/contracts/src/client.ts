import type { ApiContract, ApiMethod, ApiPath } from "./generated-api.js";

type RequestBody<M extends ApiMethod, P extends ApiPath<M>> = ApiContract<M, P>["request"];
type ResponseBody<M extends ApiMethod, P extends ApiPath<M>> = ApiContract<M, P>["response"];

type ApiRequestInit<M extends ApiMethod, P extends ApiPath<M>> = Omit<
  RequestInit,
  "body" | "method"
> & { params?: Readonly<Record<string, string>> } & ([RequestBody<M, P>] extends [never]
    ? { body?: never }
    : { body: RequestBody<M, P> });

export interface AmblaApiClient {
  request<M extends ApiMethod, P extends ApiPath<M>>(
    method: M,
    path: P,
    ...args: [RequestBody<M, P>] extends [never]
      ? [init?: ApiRequestInit<M, P>]
      : [init: ApiRequestInit<M, P>]
  ): Promise<ResponseBody<M, P>>;
}

export function createAmblaApiClient(options: {
  baseUrl: string;
  fetchImplementation?: typeof fetch;
}): AmblaApiClient {
  const fetchImplementation = options.fetchImplementation ?? fetch;
  return {
    async request(method, path, ...args) {
      const init = args[0] as
        | (Omit<RequestInit, "body" | "method"> & {
            body?: unknown;
            params?: Readonly<Record<string, string>>;
          })
        | undefined;
      const { params = {}, body, ...requestInit } = init ?? {};
      const resolvedPath = Object.entries(params).reduce(
        (current, [name, value]) => current.replace(`:${name}`, encodeURIComponent(value)),
        path as string,
      );
      const response = await fetchImplementation(new URL(resolvedPath, options.baseUrl), {
        ...requestInit,
        ...(body === undefined
          ? {}
          : {
              body: JSON.stringify(body),
              headers: { "content-type": "application/json", ...requestInit.headers },
            }),
        method,
      });
      if (!response.ok) {
        throw new Error(`AMBLA API request failed with ${String(response.status)}.`);
      }
      return (await response.json()) as never;
    },
  };
}
