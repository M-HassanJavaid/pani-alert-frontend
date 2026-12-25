import { setSignedIn, setSignedOut, useAuth } from './auth.js';

const BASE = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')}/api/v1`;

/** A failed call, with the API's stable code. Network trouble uses the code `NETWORK`. */
export class ApiError extends Error {
  constructor({ code, message, details = {} }, status = 0) {
    super(message);
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

const networkError = () =>
  new ApiError({
    code: 'NETWORK',
    message: 'We could not reach Paani Alert. Check your connection and try again.',
  });

const csrf = { 'x-paani-csrf': '1' };

async function send(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const { token } = useAuth.getState();
  try {
    return await fetch(`${BASE}${path}`, {
      method,
      signal,
      credentials: path.startsWith('/auth/') ? 'include' : 'same-origin',
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw networkError();
  }
}

let refreshing = null;
/** Gets a new access token from the refresh cookie. Parallel callers share one request. */
export function refresh() {
  refreshing ??= (async () => {
    try {
      const res = await send('/auth/refresh', { method: 'POST', headers: csrf });
      if (res.ok) {
        setSignedIn((await res.json()).data.accessToken);
        return true;
      }
      if (res.status === 401 || res.status === 403) setSignedOut();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Sends a request, renewing the session once if it has expired. Returns the raw response. */
export async function request(path, options) {
  let res = await send(path, options);
  if (res.status === 401 && !path.startsWith('/auth/') && (await refresh()))
    res = await send(path, options);
  if (res.ok) return res;
  if (res.status === 401 && !path.startsWith('/auth/')) setSignedOut();
  const json = await res.json().catch(() => null);
  if (!json?.error) throw networkError();
  throw new ApiError(json.error, res.status);
}

const json = async (path, options) => (await request(path, options)).json();

export const api = {
  get: async (path) => (await json(path)).data,
  /** For lists: `{ items, meta }`. */
  page: async (path) => {
    const { data, meta } = await json(path);
    return { items: data, meta };
  },
  post: async (path, body = {}, headers) =>
    (await json(path, { method: 'POST', body, headers })).data,
  patch: async (path, body) => (await json(path, { method: 'PATCH', body })).data,
  logout: async () => {
    await send('/auth/logout', { method: 'POST', headers: csrf }).catch(() => {});
    setSignedOut();
  },
};

/** `?a=1&b=2`, leaving out empty values. */
export function queryString(params) {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== '',
  );
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
}
