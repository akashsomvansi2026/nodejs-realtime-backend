import { APP_CONFIG } from '../../config/env.js';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  updateAuthTokens,
} from '../auth/sessionManager.js';

let refreshPromise = null;
const sessionExpiredListeners = new Set();

export function onSessionExpired(listener) {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

export function emitSessionExpired(reason = 'Your session has expired. Please sign in again.') {
  clearAuthSession();
  for (const listener of sessionExpiredListeners) {
    try {
      listener(reason);
    } catch {
      // Ignore listener errors
    }
  }
}

function buildUrl(path, query) {
  const base = APP_CONFIG.requestBaseUrl || '';
  const url = `${base}${path}`;
  if (!query || typeof query !== 'object') {
    return url;
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

function buildError(response, payload) {
  const firstIssue = Array.isArray(payload?.errors) && payload.errors[0]?.message;
  const message = firstIssue || payload?.message || `Request failed (${response.status})`;
  const error = new Error(message);
  error.status = response.status;
  error.code = payload?.code || null;
  error.payload = payload;
  return error;
}

async function rawFetchJson(path, options = {}) {
  const { query, headers, body, ...rest } = options;
  const url = buildUrl(path, query);
  let response;

  try {
    response = await fetch(url, {
      ...rest,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(headers || {}),
      },
      body: body !== undefined && typeof body !== 'string' ? JSON.stringify(body) : body,
    });
  } catch {
    const error = new Error(
      `Unable to reach the server (${APP_CONFIG.apiBaseUrl || 'same-origin'}). Check your connection.`,
    );
    error.status = 0;
    error.code = 'NETWORK_ERROR';
    throw error;
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    throw buildError(response, payload);
  }

  return payload;
}

/**
 * Single-flight refresh token rotation.
 * Concurrent requests calling refreshTokens() share the exact same in-flight
 * promise, preventing refresh-token reuse detection from revoking the session.
 */
export async function refreshTokens() {
  if (refreshPromise) {
    return refreshPromise;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    emitSessionExpired('Your session has expired. Please sign in again.');
    const error = new Error('Missing refresh token');
    error.status = 401;
    error.code = 'SESSION_EXPIRED';
    throw error;
  }

  refreshPromise = (async () => {
    try {
      const payload = await rawFetchJson('/api/v1/auth/refresh', {
        method: 'POST',
        body: { refreshToken },
      });

      const tokens = payload?.data;
      if (!tokens?.accessToken) {
        throw new Error('Invalid refresh response');
      }

      updateAuthTokens(tokens);
      return tokens;
    } catch (error) {
      if (error.status === 401 || error.status === 403 || !error.status) {
        if (error.status === 401 || error.status === 403) {
          emitSessionExpired(error.message || 'Session revoked. Please sign in again.');
        }
      }
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Public (unauthenticated) JSON request helper.
 */
export async function publicRequest(path, options = {}) {
  return rawFetchJson(path, options);
}

/**
 * Authenticated JSON request helper with automatic single-flight token refresh.
 */
export async function apiRequest(path, options = {}, { retryOnUnauthorized = true } = {}) {
  const token = getAccessToken();
  if (!token) {
    emitSessionExpired('Please sign in to continue.');
    const error = new Error('Authentication required');
    error.status = 401;
    error.code = 'AUTH_REQUIRED';
    throw error;
  }

  try {
    return await rawFetchJson(path, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error) {
    if (error.status === 401 && retryOnUnauthorized) {
      await refreshTokens();
      const nextToken = getAccessToken();
      if (!nextToken) {
        throw error;
      }
      return rawFetchJson(path, {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${nextToken}`,
        },
      });
    }
    throw error;
  }
}
