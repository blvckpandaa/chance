export type Role = "patient" | "doctor" | "clinic_admin" | "superadmin";

export interface PatientProfile {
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

const ACCESS = "access";
const REFRESH = "refresh";

export const tokens = {
  get access() {
    return localStorage.getItem(ACCESS);
  },
  get refresh() {
    return localStorage.getItem(REFRESH);
  },
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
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

async function refreshAccess(): Promise<boolean> {
  const refresh = tokens.refresh;
  if (!refresh) return false;
  const resp = await fetch("/api/auth/refresh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!resp.ok) {
    tokens.clear();
    return false;
  }
  const data = await resp.json();
  tokens.set(data.access, data.refresh);
  return true;
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; retry?: boolean } = {},
): Promise<T> {
  const { method = "GET", body, retry = true } = options;
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (tokens.access) headers.Authorization = `Bearer ${tokens.access}`;
  const lang = localStorage.getItem("lang");
  if (lang) headers["Accept-Language"] = lang;

  const resp = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (resp.status === 401 && retry && (await refreshAccess())) {
    return api<T>(path, { ...options, retry: false });
  }
  const data = resp.status === 204 ? null : await resp.json().catch(() => null);
  if (!resp.ok) throw new ApiError(resp.status, data);
  return data as T;
}

/** Fetch a protected image and return an object URL (images need the auth header). */
export async function fetchImageUrl(path: string): Promise<string | null> {
  const headers: Record<string, string> = {};
  if (tokens.access) headers.Authorization = `Bearer ${tokens.access}`;
  let resp = await fetch(`/api${path}`, { headers });
  if (resp.status === 401 && (await refreshAccess())) {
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
