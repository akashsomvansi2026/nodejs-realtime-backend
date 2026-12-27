/**
 * Centralized API and platform configuration.
 */

const isDevelopment = import.meta.env.DEV;

const configuredApiUrl = import.meta.env.VITE_API_URL;

const defaultApiUrl = isDevelopment
    ? 'http://localhost:5000'
    : window.location.origin;

const apiBaseUrl = (
    configuredApiUrl || defaultApiUrl
).replace(/\/+$/, '');

export const APP_CONFIG = Object.freeze({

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