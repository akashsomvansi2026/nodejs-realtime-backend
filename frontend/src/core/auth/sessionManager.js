/**
 * Centralized session storage manager for PulseLine Web.
 *
 * Security note:
 * The existing Node.js backend returns JWT accessToken and refreshToken in JSON
 * bodies for compatibility with both web and Flutter mobile clients (rather than
 * HttpOnly cookies). To preserve backend and Flutter compatibility while keeping
 * exposure minimal:
 *  - All token reads/writes go through this single module (never scattered across UI).
 *  - Tokens are never placed in URLs or logged to the console.
 *  - Refresh token rotation is guarded by a single-flight lock in `apiClient.js`
 *    so concurrent 401s never trigger reuse revocation.
 *  - Storage is validated on read and cleared immediately on logout, expiry, or
 *    `session:expired` socket revocation.
 *
 * Limitation:
 * Because tokens persist in `localStorage` across page reloads, any XSS vulnerability
 * in the web origin could read them. A strict CSP and escaping all user-generated
 * content (React default escaping, no `dangerouslySetInnerHTML`) mitigate this risk.
 */

const AUTH_STORAGE_KEY = 'pulseline-auth-session';

let memorySession = null;
const listeners = new Set();

function isValidSession(candidate) {
  return Boolean(
    candidate &&
      typeof candidate === 'object' &&
      typeof candidate.accessToken === 'string' &&
      candidate.accessToken.length > 0 &&
      candidate.user &&
      typeof candidate.user === 'object' &&
      candidate.user.id != null,
  );
}

function notify() {
  for (const listener of listeners) {
    try {
      listener(memorySession);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function loadAuthSession() {
  if (isValidSession(memorySession)) {
    return memorySession;
  }

  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      memorySession = null;
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!isValidSession(parsed)) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      memorySession = null;
      return null;
    }
    memorySession = parsed;
    return memorySession;
  } catch {
    memorySession = null;
    return null;
  }
}

export function saveAuthSession(session) {
  if (!isValidSession(session)) {
    clearAuthSession();
    return null;
  }

  memorySession = {
    user: session.user,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken || null,
    tokenType: session.tokenType || 'Bearer',
  };

  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(memorySession));
  } catch {
    // Storage quota or privacy mode fallback: keep in-memory session alive
  }

  notify();
  return memorySession;
}

export function updateAuthTokens({ accessToken, refreshToken, tokenType }) {
  const current = loadAuthSession();
  if (!current || !accessToken) {
    return null;
  }

  return saveAuthSession({
    ...current,
    accessToken,
    refreshToken: refreshToken || current.refreshToken,
    tokenType: tokenType || current.tokenType || 'Bearer',
  });
}

export function updateAuthUser(user) {
  const current = loadAuthSession();
  if (!current || !user) {
    return null;
  }

  return saveAuthSession({
    ...current,
    user,
  });
}

export function clearAuthSession() {
  memorySession = null;
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  notify();
}

export function getAccessToken() {
  return loadAuthSession()?.accessToken || null;
}

export function getRefreshToken() {
  return loadAuthSession()?.refreshToken || null;
}

export function getCurrentUser() {
  return loadAuthSession()?.user || null;
}

export function subscribeSession(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
