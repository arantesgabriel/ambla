import { lookup } from "node:dns/promises";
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

export function isBlockedResolvedAddress(address: string): boolean {
  const normalized = address.replace(/^::ffff:/i, "");
  if (isBlockedIpLiteral(normalized.toLowerCase())) {
    return true;
  }
  if (normalized === "::1" || normalized === "0.0.0.0") {
    return true;
  }
  const family = isIP(normalized);
  if (family === 6) {
    const head = normalized.split(":")[0]?.toLowerCase() ?? "";
    return head === "fe80" || head.startsWith("fc") || head.startsWith("fd") || normalized === "::";
  }
  return false;
}

export function createInboxUrlFetcher(options?: {
  fetchImpl?: typeof fetch;
  lookup?: (hostname: string) => Promise<ReadonlyArray<{ address: string }>>;
  maxBytes?: number;
  maxRedirects?: number;
  timeoutMs?: number;
}): InboxUrlFetcher {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const resolve =
    options?.lookup ??
    (async (hostname: string) => {
      const records = await lookup(hostname, { all: true, verbatim: true });
      return records.map((record) => ({ address: record.address }));
    });
  const timeoutMs = options?.timeoutMs ?? INBOX_FETCH_TIMEOUT_MS;
  const maxBytes = options?.maxBytes ?? INBOX_FETCH_MAX_BYTES;
  const maxRedirects = options?.maxRedirects ?? INBOX_FETCH_MAX_REDIRECTS;

  async function resolvePublic(url: URL): Promise<void> {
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
  }

  return {
    async fetchUrl(url) {
      let current = assertSafeExternalUrl(url);
      for (let hops = 0; hops <= maxRedirects; hops += 1) {
        await resolvePublic(current);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const response = await fetchImpl(current.toString(), {
            headers: { accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8" },
            method: "GET",
            redirect: "manual",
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
