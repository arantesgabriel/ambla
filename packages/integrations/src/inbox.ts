import { lookup } from "node:dns/promises";
import { request as requestHttp } from "node:http";
import { request as requestHttps } from "node:https";
import { isIP } from "node:net";

import { assertSafeExternalUrl, isBlockedIpLiteral, UnsafeInboxUrlError } from "@ambla/domain";

import { BlockedInboxUrlError, ProviderTimeoutError, ProviderUnavailableError } from "./errors.js";

export const INBOX_FETCH_TIMEOUT_MS = 4_000;
export const INBOX_FETCH_MAX_BYTES = 65_536;
export const INBOX_FETCH_MAX_REDIRECTS = 3;

export interface InboxUrlFetchResult {
  readonly excerpt?: string;
  readonly title?: string;
}

export interface InboxUrlFetcher {
  fetchUrl(url: string): Promise<InboxUrlFetchResult | undefined>;
}

interface ResolvedAddress {
  readonly address: string;
  readonly family: number;
}

interface PinnedFetchInit {
  readonly headers: Readonly<Record<string, string>>;
  readonly maxBytes: number;
  readonly method: "GET";
  readonly resolvedAddresses: readonly ResolvedAddress[];
  readonly signal: AbortSignal;
}

type PinnedFetch = (url: string, init: PinnedFetchInit) => Promise<Response>;

export function isBlockedResolvedAddress(address: string): boolean {
  const normalized = address.toLowerCase();
  if (isBlockedIpLiteral(normalized.toLowerCase())) {
    return true;
  }
  if (normalized === "::1" || normalized === "0.0.0.0") {
    return true;
  }
  const family = isIP(normalized);
  if (family === 0) {
    return true;
  }
  if (family === 6) {
    const firstHextet = Number.parseInt(normalized.split(":")[0] ?? "", 16);
    // Only globally routable unicast space (2000::/3) is useful for Inbox fetching.
    // Failing closed here also rejects IPv4-mapped/translated, loopback, ULA,
    // link-local, multicast and unspecified IPv6 forms.
    return !Number.isInteger(firstHextet) || firstHextet < 0x2000 || firstHextet > 0x3fff;
  }
  return false;
}

export function createInboxUrlFetcher(options?: {
  fetchImpl?: PinnedFetch;
  lookup?: (hostname: string) => Promise<ReadonlyArray<{ address: string; family?: number }>>;
  maxBytes?: number;
  maxRedirects?: number;
  timeoutMs?: number;
}): InboxUrlFetcher {
  const fetchImpl = options?.fetchImpl ?? pinnedFetch;
  const resolve =
    options?.lookup ??
    (async (hostname: string) => {
      const records = await lookup(hostname, { all: true, verbatim: true });
      return records.map((record) => ({ address: record.address, family: record.family }));
    });
  const timeoutMs = options?.timeoutMs ?? INBOX_FETCH_TIMEOUT_MS;
  const maxBytes = options?.maxBytes ?? INBOX_FETCH_MAX_BYTES;
  const maxRedirects = options?.maxRedirects ?? INBOX_FETCH_MAX_REDIRECTS;

  async function resolvePublic(url: URL): Promise<ResolvedAddress[]> {
    try {
      assertSafeExternalUrl(url.toString());
    } catch (error) {
      if (error instanceof UnsafeInboxUrlError) {
        throw new BlockedInboxUrlError(error.message);
      }
      throw error;
    }
    const records = await resolve(url.hostname);
    if (
      records.length === 0 ||
      records.some((record) => isBlockedResolvedAddress(record.address))
    ) {
      throw new BlockedInboxUrlError();
    }
    return records.map((record) => ({
      address: record.address,
      family: record.family ?? isIP(record.address),
    }));
  }

  return {
    async fetchUrl(url) {
      let current = assertSafeExternalUrl(url);
      for (let hops = 0; hops <= maxRedirects; hops += 1) {
        const resolvedAddresses = await resolvePublic(current);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const response = await fetchImpl(current.toString(), {
            headers: { accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8" },
            maxBytes,
            method: "GET",
            resolvedAddresses,
            signal: controller.signal,
          });
          if ([301, 302, 303, 307, 308].includes(response.status)) {
            const location = response.headers.get("location");
            if (!location || hops === maxRedirects) {
              throw new BlockedInboxUrlError();
            }
            current = assertSafeExternalUrl(new URL(location, current).toString());
            continue;
          }
          if (!response.ok) {
            throw new ProviderUnavailableError("Inbox");
          }
          const buffer = new Uint8Array(await response.arrayBuffer());
          if (buffer.byteLength > maxBytes) {
            throw new ProviderUnavailableError("Inbox");
          }
          const body = new TextDecoder().decode(buffer);
          const title =
            firstMatch(body, /<title[^>]*>([^<]+)<\/title>/i) ??
            firstMatch(body, /property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ??
            firstMatch(body, /content=["']([^"']+)["'][^>]*property=["']og:title["']/i);
          const excerpt = body
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 400);
          return {
            ...(title === undefined ? {} : { title: decodeHtml(title).slice(0, 120) }),
            ...(excerpt.length > 0 ? { excerpt } : {}),
          };
        } catch (error) {
          if (error instanceof BlockedInboxUrlError || error instanceof UnsafeInboxUrlError) {
            throw error instanceof BlockedInboxUrlError
              ? error
              : new BlockedInboxUrlError(error.message);
          }
          if (error instanceof Error && error.name === "AbortError") {
            throw new ProviderTimeoutError("Inbox");
          }
          if (error instanceof ProviderUnavailableError) {
            throw error;
          }
          throw new ProviderUnavailableError("Inbox");
        } finally {
          clearTimeout(timeout);
        }
      }
      throw new BlockedInboxUrlError();
    },
  };
}

function pinnedFetch(urlValue: string, init: PinnedFetchInit): Promise<Response> {
  const url = new URL(urlValue);
  const destination = init.resolvedAddresses[0];
  if (!destination) {
    return Promise.reject(new BlockedInboxUrlError());
  }
  return new Promise<Response>((resolve, reject) => {
    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      init.signal.removeEventListener("abort", abort);
      action();
    };
    const request = (url.protocol === "https:" ? requestHttps : requestHttp)(
      {
        family: destination.family,
        headers: { ...init.headers, host: url.host },
        hostname: destination.address,
        method: init.method,
        path: `${url.pathname}${url.search}`,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        ...(url.protocol === "https:" ? { servername: url.hostname } : {}),
      },
      (response) => {
        const chunks: Uint8Array[] = [];
        let size = 0;
        response.on("error", (error) => finish(() => reject(error)));
        const declaredSize = Number.parseInt(response.headers["content-length"] ?? "", 10);
        if (Number.isFinite(declaredSize) && declaredSize > init.maxBytes) {
          response.destroy(new ProviderUnavailableError("Inbox"));
        }
        response.on("data", (chunk: Buffer) => {
          size += chunk.byteLength;
          if (size > init.maxBytes) {
            response.destroy(new ProviderUnavailableError("Inbox"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          const headers = new Headers();
          for (const [name, value] of Object.entries(response.headers)) {
            if (value !== undefined) {
              headers.set(name, Array.isArray(value) ? value.join(", ") : value);
            }
          }
          finish(() =>
            resolve(
              new Response(Buffer.concat(chunks), {
                headers,
                status: response.statusCode ?? 502,
              }),
            ),
          );
        });
      },
    );
    const abort = () => {
      const error = new Error("Inbox request aborted");
      error.name = "AbortError";
      request.destroy(error);
    };
    request.on("error", (error) => finish(() => reject(error)));
    init.signal.addEventListener("abort", abort, { once: true });
    if (init.signal.aborted) {
      abort();
      return;
    }
    request.end();
  });
}

function firstMatch(body: string, pattern: RegExp): string | undefined {
  const match = pattern.exec(body);
  const value = match?.[1]?.trim();
  return value && value.length > 0 ? value : undefined;
}

function decodeHtml(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}
