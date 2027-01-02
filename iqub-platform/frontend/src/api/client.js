import { ENV } from '../config/env';

let accessTokenGetter = () => null;

export function configureAccessTokenGetter(getter) {
  accessTokenGetter = typeof getter === 'function' ? getter : () => null;
}

/**
 * Normalized error matching the backend envelope { code, message, details }
 * defined in System Design Section 8.1 and backend/src/shared/errors.js.
 */
export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
  }
}

async function parseJsonSafely(response) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Centralized HTTP client targeting backend /api/v1.
 * Sends credentials: 'include' so the 7-day httpOnly refresh cookie works seamlessly.
 * Never logs request payloads, phone numbers, Authorization headers, or JWT tokens.
 */
export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    headers = {},
    auth = false,
    timeoutMs = ENV.REQUEST_TIMEOUT_MS,
  } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !isFormData && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = accessTokenGetter();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${ENV.API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new ApiError(0, 'REQUEST_TIMEOUT', 'Request timed out');
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the backend API');
  } finally {
    clearTimeout(timerId);
  }

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    const code =
      (data && typeof data.code === 'string' && data.code) ||
      (response.status === 404
        ? 'NOT_FOUND'
        : response.status === 429
          ? 'RATE_LIMITED'
          : response.status === 401
            ? 'UNAUTHORIZED'
            : response.status >= 500
              ? 'SERVICE_UNAVAILABLE'
              : 'REQUEST_ERROR');

    const message = (data && typeof data.message === 'string' && data.message) || 'Request failed';
    const details = data && Array.isArray(data.details) ? data.details : [];
    throw new ApiError(response.status, code, message, details);
  }

  return data;
}
