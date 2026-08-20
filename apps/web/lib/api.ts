export function apiUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
  return new URL(path, base).toString();
}

export async function requestJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T; ok: boolean; status: number }> {
  try {
    const response = await fetch(apiUrl(path), {
      credentials: "include",
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...init?.headers,
      },
    });
    const data = (await response.json().catch(() => ({}))) as T;
    return { data, ok: response.ok, status: response.status };
  } catch {
    return { data: {} as T, ok: false, status: 0 };
  }
}

export async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await requestJson<T>(path, init);
  return result.data;
}
