/**
 * Centralized API client for Kshoni Express backend.
 * Authentication uses HttpOnly cookies (credentials: 'include') + double-submit CSRF header.
 */

let csrfToken = null;
let onUnauthorizedCallback = null;
let onImpersonationExpiredCallback = null;

export function setAuthToken() {
  // No-op: JWTs are stored strictly in HttpOnly cookies set by the server.
}

export function setCsrfToken(token) {
  csrfToken = token || null;
}

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function registerUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

export function registerImpersonationExpiredHandler(handler) {
  onImpersonationExpiredCallback = handler;
}

export class ApiError extends Error {
  constructor(message, status, details = null, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export async function apiRequest(endpoint, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuthHandler = false, signal } = options;
  const activeCsrf = csrfToken || readCookie('kshoni_csrf');

  const requestHeaders = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(activeCsrf && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase())
      ? { 'X-CSRF-Token': activeCsrf }
      : {}),
    ...headers
  };

  const response = await fetch(endpoint, {
    method,
    credentials: 'include',
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401) {
      if (data?.code === 'IMPERSONATION_EXPIRED' && onImpersonationExpiredCallback) {
        onImpersonationExpiredCallback();
      } else if (!skipAuthHandler && onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
    }
    throw new ApiError(
      data?.message || `Request failed (${response.status})`,
      response.status,
      data?.errors || null,
      data?.code || null
    );
  }

  return data;
}
