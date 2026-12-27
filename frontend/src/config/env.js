/**
<<<<<<< HEAD
 * Centralized API, WebSocket, and platform configuration.
 * Never hardcode production URLs inside individual components.
 *
 * Resolution rules:
 * - Development (Vite dev server): REST uses relative `/api/...` and Socket.IO uses
 *   `window.location.origin` so Vite proxies handle `/api` and `/socket.io` without CORS.
 * - Production (served at root `/` on the backend): defaults to same-origin
 *   (`window.location.origin`) unless `VITE_API_URL` is explicitly provided at build time.
 *   Never falls back to `localhost` in production builds.
=======
 * Centralized API and platform configuration.
>>>>>>> 7411d39191e711f2807c6f386254261993402d25
 */

const isDevelopment = import.meta.env.DEV;

const configuredApiUrl = import.meta.env.VITE_API_URL;

const defaultApiUrl = isDevelopment
    ? 'http://localhost:5000'
    : window.location.origin;

const apiBaseUrl = (
    configuredApiUrl || defaultApiUrl
).replace(/\/+$/, '');

function resolveApiBaseUrl() {
  const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
  if (configured) {
    return configured;
  }

  if (import.meta.env.DEV) {
    return DEFAULT_LOCAL_API;
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }

  return '';
}

function resolveRequestBaseUrl() {
  if (import.meta.env.DEV) {
    return '';
  }
  return resolveApiBaseUrl();
}

function resolveSocketBaseUrl() {
  const configured = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || '')
    .trim()
    .replace(/\/$/, '');

  if (import.meta.env.DEV) {
    return typeof window !== 'undefined' ? window.location.origin : DEFAULT_LOCAL_API;
  }

  if (configured) {
    return configured;
  }

  return typeof window !== 'undefined' ? window.location.origin.replace(/\/$/, '') : '';
}

export const APP_CONFIG = Object.freeze({
<<<<<<< HEAD
  appName: 'PulseLine',
  tagline: 'Stay Connected. Wherever Life Takes You.',
  apiBaseUrl: resolveApiBaseUrl(),
  requestBaseUrl: resolveRequestBaseUrl(),
  socketBaseUrl: resolveSocketBaseUrl(),
  githubUrl: 'https://github.com/akashsomvansi2026/nodejs-realtime-backend',
  swaggerPath: '/swagger',
  get swaggerUrl() {
    return `${this.apiBaseUrl}${this.swaggerPath}`;
  },
});
=======

    appName: 'PulseLine',

    tagline: 'Stay Connected. Wherever Life Takes You.',

    isDevelopment,

    isProduction: import.meta.env.PROD,

    apiBaseUrl,

    socketUrl: isDevelopment
        ? window.location.origin
        : apiBaseUrl,

    githubUrl:
        'https://github.com/akashsomvansi2026/nodejs-realtime-backend',

    swaggerPath: '/swagger',

    get swaggerUrl() {
        return `${this.apiBaseUrl}${this.swaggerPath}`;
    }

});
>>>>>>> 7411d39191e711f2807c6f386254261993402d25
