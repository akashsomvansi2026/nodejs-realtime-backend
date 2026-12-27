/**
 * Centralized API and platform configuration.
 * Never hardcode production URLs inside individual components.
 */
const DEFAULT_LOCAL_API = 'http://localhost:5000';

export const APP_CONFIG = Object.freeze({
  appName: 'PulseLine',
  tagline: 'Stay Connected. Wherever Life Takes You.',
  apiBaseUrl: (import.meta.env.VITE_API_URL || DEFAULT_LOCAL_API).replace(/\/$/, ''),
  githubUrl: 'https://github.com/akashsomvansi2026/nodejs-realtime-backend',
  swaggerPath: '/swagger',
  get swaggerUrl() {
    return `${this.apiBaseUrl}${this.swaggerPath}`;
  },
});
