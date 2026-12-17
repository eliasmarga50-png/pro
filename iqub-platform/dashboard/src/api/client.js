const DEFAULT_BASE_URL = 'http://localhost:5000/api/v1';

let inMemoryToken = null;
let onUnauthorizedCallback = null;

export function getApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

export function isMocksEnabled() {
  return import.meta.env.VITE_USE_MOCKS === 'true';
}

export function setAccessToken(token) {
  inMemoryToken = token || null;
}

export function getAccessToken() {
  return inMemoryToken;
}

export function clearAccessToken() {
  inMemoryToken = null;
}

export function setOnUnauthorized(handler) {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
}

export class ApiError extends Error {
  constructor({ code = 'API_ERROR', message = 'Request failed', details = null, status = 500 }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuth = false } = options;
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;

  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (!skipAuth && inMemoryToken) {
    requestHeaders.Authorization = `Bearer ${inMemoryToken}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the backend API server.',
      details: null,
      status: 0,
    });
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }

    throw new ApiError({
      code: payload?.code || `HTTP_${response.status}`,
      message: payload?.message || response.statusText || 'Request failed',
      details: payload?.details ?? null,
      status: response.status,
    });
  }

  return payload;
}
