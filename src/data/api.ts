/**
 * The HTTP seam to the EZRA Pro FastAPI backend: the same API the web dashboard
 * uses, called directly. Native apps aren't subject to CORS.
 *
 *   Authorization: Bearer <supabase access token>   who is asking
 *   X-Operator-Id: <workspace uuid>                 which workspace
 *
 * Errors arrive as `{ "error": "..." }`. Writes are never retried, because a
 * replayed POST could take a second payment. A read that fails fast (a dropped
 * connection, or Render swapping instances) is retried once.
 */
import Constants from 'expo-constants';

import { accessToken } from '@/auth/supabase';
import { env } from '@/lib/env';

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
  get isAuth() {
    return this.status === 401;
  }
  get isForbidden() {
    return this.status === 403;
  }
}

let workspaceId: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setWorkspaceId(id: string | null) {
  workspaceId = id;
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

const TRANSIENT = new Set([0, 502, 503, 504]);
const appVersion = Constants.expoConfig?.version ?? '0.0.0';

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Render may be waking from idle, so the default is generous. */
  timeoutMs?: number;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const attempts = method === 'GET' ? 2 : 1;
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await send<T>(path, method, options);
    } catch (err) {
      last = err;
      const status = err instanceof ApiError ? err.status : 0;
      if (!TRANSIENT.has(status) || attempt === attempts - 1) break;
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw last;
}

async function send<T>(path: string, method: string, options: Options): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Locale': 'en',
    'X-App-Version': appVersion,
    'X-Client': 'ezrapro-mobile',
  };
  const token = await accessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (workspaceId) headers['X-Operator-Id'] = workspaceId;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}/api${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError("Can't reach EZRA Pro. Check your connection.", 0);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    if (res.status === 401) onUnauthorized?.();
    const detail = data && typeof data === 'object' && 'error' in data ? (data as { error: unknown }).error : null;
    const message = typeof detail === 'string' && detail ? detail : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
