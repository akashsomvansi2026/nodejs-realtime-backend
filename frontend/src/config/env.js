/**
 * Centralized API, WebSocket and platform configuration.
 *
 * Development: REST uses relative `/api/...` and Socket.IO uses `window.location.origin`
 * via the Vite dev proxies.
 * Production: defaults to same-origin (`window.location.origin`) unless `VITE_API_URL`
 * or `VITE_SOCKET_URL` is explicitly provided at build time.
 */

const DEFAULT_LOCAL_API = 'http://localhost:5000';

const isDevelopment = import.meta.env.DEV;
const isProduction = import.meta.env.PROD;

function normalizeUrl(url = '') {
  return String(url).trim().replace(/\/+$/, '');
}

const browserOrigin =
  typeof window !== 'undefined' && window.location?.origin
    ? normalizeUrl(window.location.origin)
    : '';

const configuredApiUrl = normalizeUrl(import.meta.env.VITE_API_URL || '');
const configuredSocketUrl = normalizeUrl(import.meta.env.VITE_SOCKET_URL || '');

const apiBaseUrl = configuredApiUrl || (isDevelopment ? DEFAULT_LOCAL_API : browserOrigin);
const requestBaseUrl = isDevelopment ? '' : apiBaseUrl;
const socketBaseUrl = isDevelopment
  ? browserOrigin || DEFAULT_LOCAL_API
  : configuredSocketUrl || apiBaseUrl;

export const APP_CONFIG = Object.freeze({
  appName: 'Kinora',
  fullName: 'Kinora — Family Safety Network',
  tagline: 'Always close. Always cared for.',
  hindiTagline: 'Apne, hamesha saath.',
  slogan: 'Connect. Care. Protect.',
  isDevelopment,
  isProduction,
  apiBaseUrl,
  requestBaseUrl,
  socketBaseUrl,
  socketUrl: socketBaseUrl,
  githubUrl: 'https://github.com/akashsomvansi2026/nodejs-realtime-backend',
  swaggerPath: '/swagger',
  get swaggerUrl() {
    return `${this.apiBaseUrl}${this.swaggerPath}`;
  },
});
