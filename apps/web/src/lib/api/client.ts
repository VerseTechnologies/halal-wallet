/**
 * Typed fetch wrapper for the Halal Wallet Nest API.
 *
 * Security note (v1):
 *   - Access token is held in module-scope memory by default (no XSS pickup
 *     unless code is hijacked) and additionally persisted in localStorage so
 *     full-page reloads survive. Localstorage is XSS-readable — a stricter v2
 *     should move refresh to an httpOnly cookie set server-side.
 *   - Refresh token is treated identically for v1. The API has an `/auth/refresh`
 *     endpoint we hit automatically on 401.
 */

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

const ACCESS_KEY = 'zubbi.access';
const REFRESH_KEY = 'zubbi.refresh';

/** In-memory cache (preferred). */
let memAccess: string | null = null;
let memRefresh: string | null = null;

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function getAccessToken(): string | null {
  if (memAccess) return memAccess;
  if (isBrowser()) {
    const v = window.localStorage.getItem(ACCESS_KEY);
    if (v) memAccess = v;
    return memAccess;
  }
  return null;
}

export function getRefreshToken(): string | null {
  if (memRefresh) return memRefresh;
  if (isBrowser()) {
    const v = window.localStorage.getItem(REFRESH_KEY);
    if (v) memRefresh = v;
    return memRefresh;
  }
  return null;
}

export function setTokens(access: string | null, refresh: string | null): void {
  memAccess = access;
  memRefresh = refresh;
  if (!isBrowser()) return;
  if (access) window.localStorage.setItem(ACCESS_KEY, access);
  else window.localStorage.removeItem(ACCESS_KEY);
  if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh);
  else window.localStorage.removeItem(REFRESH_KEY);
  // Sync a cookie so the Next.js middleware can gate routes server-side.
  if (access) {
    document.cookie = `zubbi.auth=1; path=/; max-age=2592000; SameSite=Lax`;
  } else {
    document.cookie = 'zubbi.auth=; path=/; max-age=0; SameSite=Lax';
  }
}

export function clearTokens(): void {
  setTokens(null, null);
}

export class ApiError extends Error {
  statusCode: number;
  code: string;
  details: unknown;
  constructor(opts: { statusCode: number; code: string; message: string; details?: unknown }) {
    super(opts.message);
    this.statusCode = opts.statusCode;
    this.code = opts.code;
    this.details = opts.details;
  }
}

export interface ApiOptions extends Omit<RequestInit, 'body' | 'method'> {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Pass FormData directly (multipart). */
  form?: FormData;
  /** Skip auth header (e.g. login/signup). */
  anonymous?: boolean;
}

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (refreshing) return refreshing;
  const rt = getRefreshToken();
  if (!rt) return false;
  refreshing = (async () => {
    try {
      const res = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!res.ok) {
        clearTokens();
        return false;
      }
      const data = (await res.json()) as { accessToken: string; refreshToken: string };
      setTokens(data.accessToken, data.refreshToken ?? rt);
      return true;
    } catch {
      clearTokens();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function rawRequest<T>(path: string, opts: ApiOptions): Promise<T> {
  const url = path.startsWith('http') ? path : `${BASE}${path}`;
  const headers = new Headers(opts.headers);
  if (!opts.anonymous) {
    const t = getAccessToken();
    if (t) headers.set('authorization', `Bearer ${t}`);
  }
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form;
    // let the browser set the multipart boundary
  } else if (opts.body !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(opts.body);
  }
  headers.set('accept', 'application/json');

  const res = await fetch(url, {
    ...opts,
    method: opts.method ?? 'GET',
    headers,
    body,
    cache: 'no-store',
  });

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const errPayload = (parsed ?? {}) as Record<string, unknown>;
    throw new ApiError({
      statusCode: res.status,
      code: typeof errPayload.code === 'string' ? errPayload.code : `HTTP_${res.status}`,
      message:
        typeof errPayload.message === 'string'
          ? errPayload.message
          : res.statusText || 'Request failed',
      details: errPayload.details,
    });
  }
  return parsed as T;
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  try {
    return await rawRequest<T>(path, opts);
  } catch (err) {
    if (err instanceof ApiError && err.statusCode === 401 && !opts.anonymous) {
      const ok = await tryRefresh();
      if (ok) return rawRequest<T>(path, opts);
    }
    throw err;
  }
}

export const API_BASE = BASE;
