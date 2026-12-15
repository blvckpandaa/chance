import { clearQuizDrafts } from "./quizDraft";

export type Role = "patient" | "doctor" | "clinic_admin" | "superadmin";

export interface PatientProfile {
  region?: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  age: number | null;
  consent_given: boolean;
  consent_at: string | null;
  consent_version: string;
  journey_stage?: "screening" | "followup" | "diagnosis" | "treatment";
}

export interface User {
  id: number;
  phone: string;
  role: Role;
  language: "uz" | "ru";
  clinic: number | null;
  clinic_name: string | null;
  profile: PatientProfile | null;
}

// Keep Mini App credentials scoped to its webview, separate from browser sign-in.
export const telegramLaunch = /^\/telegram\/?$/i.test(location.pathname);
if (telegramLaunch) sessionStorage.setItem("chance.mini", "1");
export const miniApp = () => sessionStorage.getItem("chance.mini") === "1";
const storage = miniApp() ? sessionStorage : localStorage;
const ACCESS = "access";
const REFRESH = "refresh";
let sessionVersion = 0;

export const tokens = {
  get version() {
    return sessionVersion;
  },
  get access() {
    return storage.getItem(ACCESS);
  },
  get refresh() {
    return storage.getItem(REFRESH);
  },
  start(access: string, refresh: string) {
    sessionVersion++;
    clearQuizDrafts();
    tokens.set(access, refresh);
  },
  set(access: string, refresh?: string) {
    storage.setItem(ACCESS, access);
    if (refresh) storage.setItem(REFRESH, refresh);
  },
  clear() {
    sessionVersion++;
    clearQuizDrafts();
    storage.removeItem(ACCESS);
    storage.removeItem(REFRESH);
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public data: unknown,
  ) {
    super(`API ${status}`);
  }
}

// Parallel requests with one expired token must share the same refresh.
let refreshing: { token: string; result: Promise<boolean> } | undefined;
async function refreshAccess(access: string | null, version: number): Promise<boolean> {
  if (version !== tokens.version || !access || !tokens.refresh) return false;
  if (access !== tokens.access) return Boolean(tokens.access);
  const token = tokens.refresh;
  if (refreshing?.token !== token) {
    const result = rotateTokens(token).finally(() => {
      if (refreshing?.token === token) refreshing = undefined;
    });
    refreshing = { token, result };
  }
  const refreshed = await refreshing.result;
  return refreshed && version === tokens.version;
}

async function rotateTokens(refresh: string): Promise<boolean> {
  const resp = await fetch("/api/auth/refresh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (tokens.refresh !== refresh) return false;
  if (!resp.ok) {
    tokens.clear();
    return false;
  }
  const data = await resp.json();
  if (tokens.refresh !== refresh) return false;
  tokens.set(data.access, data.refresh);
  return true;
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; retry?: boolean; anonymous?: boolean } = {},
): Promise<T> {
  const { method = "GET", body, retry = true } = options;
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  const access = options.anonymous ? null : tokens.access;
  const { version } = tokens;
  if (access) headers.Authorization = `Bearer ${access}`;
  const lang = localStorage.getItem("lang");
  if (lang) headers["Accept-Language"] = lang;

  const resp = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (resp.status === 401 && retry && (await refreshAccess(access, version))) {
    return api<T>(path, { ...options, retry: false });
  }
  const data = resp.status === 204 ? null : await resp.json().catch(() => null);
  if (!resp.ok) throw new ApiError(resp.status, data);
  return data as T;
}

// Signing in to a different cabinet must never send or refresh the previous account's token.
export function loginRequest<T>(path: string, body?: unknown) {
  return api<T>(`/auth/${path}/`, { method: body ? "POST" : "GET", body, anonymous: true, retry: false });
}

/** Fetch a protected image and return an object URL (images need the auth header). */
export async function fetchImageUrl(path: string): Promise<string | null> {
  const headers: Record<string, string> = {};
  const { access, version } = tokens;
  if (access) headers.Authorization = `Bearer ${access}`;
  let resp = await fetch(`/api${path}`, { headers });
  if (resp.status === 401 && (await refreshAccess(access, version))) {
    resp = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${tokens.access}` } });
  }
  if (!resp.ok) return null;
  return URL.createObjectURL(await resp.blob());
}

export function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.data && typeof err.data === "object") {
    const d = err.data as Record<string, unknown>;
    if (typeof d.detail === "string") return d.detail;
    const first = Object.values(d)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return fallback;
}

export function homeFor(role: Role): string {
  return {
    patient: "/patient",
    doctor: "/doctor",
    clinic_admin: "/clinic",
    superadmin: "/admin",
  }[role];
}
