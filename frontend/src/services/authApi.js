import { APP_CONFIG } from '../config/env.js';

const AUTH_STORAGE_KEY = 'pulseline-auth-session';

function getApiBase() {
  // In Vite dev, use relative path so the Vite /api proxy avoids CORS issues.
  if (import.meta.env.DEV) {
    return '';
  }
  return APP_CONFIG.apiBaseUrl;
}

async function requestJson(path, options = {}) {
  const url = `${getApiBase()}${path}`;
  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      `Unable to reach the backend server (${APP_CONFIG.apiBaseUrl}). Make sure it is running.`,
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const firstIssue = Array.isArray(payload?.errors) && payload.errors[0]?.message;
    const message = firstIssue || payload?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export function saveAuthSession(session) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.accessToken || !parsed?.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function loginUser({ email, password }) {
  const payload = await requestJson('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });

  const session = payload?.data;
  if (session?.accessToken && session?.refreshToken) {
    saveAuthSession(session);
  }
  return session;
}

export async function registerUser({ name, email, phone, password }) {
  const body = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
  };

  if (phone && phone.trim()) {
    body.phone = phone.trim();
  }

  const payload = await requestJson('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  return payload?.data;
}

export async function logoutUser(refreshToken) {
  if (refreshToken) {
    try {
      await requestJson('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Always clear local session even if server logout fails
    }
  }
  clearAuthSession();
}
