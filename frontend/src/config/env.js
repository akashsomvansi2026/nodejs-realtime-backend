/**
 * Centralized API, WebSocket and platform configuration.
 */

const DEFAULT_LOCAL_API = 'http://localhost:5000';

const isDevelopment = import.meta.env.DEV;

const isProduction = import.meta.env.PROD;

const normalizeUrl = (url = '') => {

    return url.trim().replace(/\/+$/, '');
};

const browserOrigin =
    typeof window !== 'undefined'
        ? normalizeUrl(window.location.origin)
        : '';

const configuredApiUrl = normalizeUrl(
    import.meta.env.VITE_API_URL || ''
);

const configuredSocketUrl = normalizeUrl(
    import.meta.env.VITE_SOCKET_URL || ''
);

// API base URL
const apiBaseUrl = configuredApiUrl || (

    isDevelopment
        ? DEFAULT_LOCAL_API
        : browserOrigin
);

// Development REST requests use Vite proxy
const requestBaseUrl = isDevelopment
    ? ''
    : apiBaseUrl;

// Development Socket.IO uses Vite proxy
const socketBaseUrl = isDevelopment
    ? browserOrigin
    : configuredSocketUrl || apiBaseUrl;

export const APP_CONFIG = Object.freeze({

    appName: 'PulseLine',

    tagline: 'Stay Connected. Wherever Life Takes You.',

    isDevelopment,

    isProduction,

    apiBaseUrl,

    requestBaseUrl,

    socketBaseUrl,

    // Backward compatibility
    socketUrl: socketBaseUrl,

    githubUrl:
        'https://github.com/akashsomvansi2026/nodejs-realtime-backend',

    swaggerPath: '/swagger',

    get swaggerUrl() {

        return `${this.apiBaseUrl}${this.swaggerPath}`;
    }

});