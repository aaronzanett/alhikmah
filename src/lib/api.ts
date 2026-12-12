/** Error thrown for any non-2xx API response; `message` is the server's user-facing text. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();

/** Called whenever the server says the session is gone (401), so the app can sign the user out. */
export function onUnauthorized(listener: Listener) {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

/**
 * Calls the backend at `/api/...` with the session cookie.
 * In development Vite proxies `/api` to the Node server (see vite.config.ts).
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Tidak dapat terhubung ke server. Periksa koneksi atau pastikan server berjalan.");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") unauthorizedListeners.forEach((l) => l());
    // 502/503/504 without a JSON body come from the dev proxy when the API server is not running.
    const serverDown = !data && [502, 503, 504].includes(res.status);
    const message =
      data && typeof data.error === "string"
        ? data.error
        : serverDown
          ? "Server sedang tidak dapat dihubungi. Coba beberapa saat lagi atau hubungi administrator."
          : `Permintaan gagal (${res.status}).`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}
