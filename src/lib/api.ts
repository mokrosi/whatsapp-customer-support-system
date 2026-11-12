import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { en } from "@/i18n/messages";
import { createTranslator, type MessageKey } from "@/i18n/translate";

/**
 * Server errors carry a stable `code`; show them in the UI language.
 * Unknown codes (e.g. field validation) keep the server's message.
 */
function localize(code: string | undefined, fallback: string, details: unknown) {
  if (!code || typeof document === "undefined" || !(code in en.common.apiErrors)) return fallback;
  const lang = document.documentElement.lang;
  const t = createTranslator(isLocale(lang) ? lang : DEFAULT_LOCALE);
  const d = (details ?? {}) as { assignee?: { name?: string } | null; open?: number; max?: number };
  return t(`common.apiErrors.${code}` as MessageKey, {
    name: d.assignee?.name ?? "",
    open: d.open ?? "",
    max: d.max ?? "",
  });
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !url.includes("/auth/login")) {
      // Full reload on purpose: drops all client state and the socket.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    }
    const message = localize(data.code, data.error ?? `Request failed (${res.status})`, data.details);
    throw new ApiRequestError(message, res.status, data.code, data.details);
  }
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>("GET", url),
  post: <T = { ok: true }>(url: string, body?: unknown) => request<T>("POST", url, body ?? {}),
  patch: <T = { ok: true }>(url: string, body: unknown) => request<T>("PATCH", url, body),
  del: <T = { ok: true }>(url: string) => request<T>("DELETE", url),
};

/** SWR fetcher. */
export const fetcher = <T>(url: string) => api.get<T>(url);
