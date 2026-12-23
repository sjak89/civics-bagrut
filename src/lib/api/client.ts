export type ApiResult<T = unknown> =
  { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

/** Calls one of this app's API routes. Never throws; failures come back in Hebrew. */
export async function callApi<T = unknown>(
  path: string,
  {
    method = "POST",
    body = {},
  }: { method?: "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // Lets a save finish when the student leaves the page.
      keepalive: true,
    });
    const payload = await response.json();
    if (response.ok) return { ok: true, data: payload.data as T };
    return { ok: false, status: response.status, ...payload.error };
  } catch {
    return {
      ok: false,
      status: 0,
      code: "network",
      message: "אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.",
    };
  }
}
