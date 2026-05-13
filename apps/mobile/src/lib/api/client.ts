/**
 * fetch wrapper with bearer-token attach + refresh-on-401.
 *
 * Reads the base URL from `EXPO_PUBLIC_API_BASE_URL`. Never bake it.
 */

import {
  getAccessToken,
  loadRefreshToken,
  setAccessToken,
  saveRefreshToken,
  clearSession,
} from '../auth/session';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:4000';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(opts: { status: number; code: string; message: string; details?: unknown }) {
    super(opts.message);
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details;
  }
}

interface FetchOpts {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  // Multipart body (e.g. receipt upload). When provided, `body` is ignored.
  form?: FormData;
  // Skip the auto-refresh dance, used by `/auth/refresh` itself.
  skipRefresh?: boolean;
  // Don't attach an access token, used by login/signup/refresh.
  anonymous?: boolean;
  // Abort in-flight request (used by OCR poll cleanup, etc.).
  signal?: AbortSignal;
}

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refresh = await loadRefreshToken();
    if (!refresh) return false;
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refresh }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as {
        accessToken: string;
        refreshToken: string;
        accessExpiresIn: number;
      };
      setAccessToken(data.accessToken, data.accessExpiresIn);
      await saveRefreshToken(data.refreshToken);
      return true;
    } catch {
      return false;
    }
  })();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export async function apiFetch<T = unknown>(path: string, opts: FetchOpts = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(opts.headers ?? {}),
  };

  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form as unknown as BodyInit;
    // Let fetch set the multipart boundary
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }

  if (!opts.anonymous) {
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const doFetch = async () =>
    fetch(url, {
      method: opts.method ?? (body ? 'POST' : 'GET'),
      headers,
      body,
      signal: opts.signal,
    });

  let res = await doFetch();

  if (res.status === 401 && !opts.anonymous && !opts.skipRefresh) {
    const ok = await tryRefresh();
    if (!ok) {
      await clearSession();
      throw new ApiError({ status: 401, code: 'UNAUTHENTICATED', message: 'Session expired' });
    }
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    res = await doFetch();
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const err = (parsed ?? {}) as { code?: string; message?: string; details?: unknown };
    throw new ApiError({
      status: res.status,
      code: err.code ?? `HTTP_${res.status}`,
      message: err.message ?? res.statusText ?? 'Request failed',
      details: err.details,
    });
  }
  return parsed as T;
}

export const API_BASE_URL = BASE_URL;
