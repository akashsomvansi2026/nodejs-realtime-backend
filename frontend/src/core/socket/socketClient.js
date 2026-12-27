import { io } from 'socket.io-client';
import { APP_CONFIG } from '../../config/env.js';
import { emitSessionExpired, refreshTokens } from '../api/apiClient.js';
import { getAccessToken } from '../auth/sessionManager.js';
import { SOCKET_EVENTS } from './socketEvents.js';

let socketInstance = null;
let currentToken = null;
let connectionStatus = 'disconnected'; // 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
let authRefreshAttempted = false;
const statusListeners = new Set();

function setStatus(nextStatus, errorMessage = null) {
  connectionStatus = nextStatus;
  for (const listener of statusListeners) {
    try {
      listener(connectionStatus, errorMessage);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getSocketStatus() {
  return connectionStatus;
}

export function subscribeSocketStatus(listener) {
  statusListeners.add(listener);
  listener(connectionStatus, null);
  return () => {
    statusListeners.delete(listener);
  };
}

export function getSocket() {
  return socketInstance;
}

/**
 * Connect (or reuse) the single authenticated Socket.IO client.
 * Never spawns duplicate connections for the same authenticated session.
 */
export function connectSocket() {
  const token = getAccessToken();
  if (!token) {
    disconnectSocket();
    return null;
  }

  if (socketInstance) {
    if (currentToken !== token) {
      currentToken = token;
      socketInstance.auth = { token };
      if (!socketInstance.connected) {
        setStatus('connecting');
        socketInstance.connect();
      }
    } else if (!socketInstance.connected) {
      setStatus('connecting');
      socketInstance.connect();
    }
    return socketInstance;
  }

  currentToken = token;
  setStatus('connecting');

  socketInstance = io(APP_CONFIG.socketBaseUrl || undefined, {
    path: '/socket.io',
    transports: ['polling', 'websocket'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 15000,
    withCredentials: false,
    auth: { token },
  });

  socketInstance.on('connect', () => {
    authRefreshAttempted = false;
    setStatus('connected');
  });

  socketInstance.on(SOCKET_EVENTS.CONNECTION.SUCCESS, () => {
    authRefreshAttempted = false;
    setStatus('connected');
  });

  socketInstance.on('disconnect', (reason) => {
    if (reason === 'io client disconnect') {
      setStatus('disconnected');
    } else {
      setStatus('reconnecting');
    }
  });

  socketInstance.io.on('reconnect_attempt', () => {
    const latestToken = getAccessToken();
    if (latestToken && socketInstance) {
      currentToken = latestToken;
      socketInstance.auth = { token: latestToken };
    }
    setStatus('reconnecting');
  });

  socketInstance.io.on('reconnect', () => {
    authRefreshAttempted = false;
    setStatus('connected');
  });

  socketInstance.on('connect_error', async (error) => {
    const msg = error?.message || 'Socket connection failed';
    const isAuthError =
      /token|auth|expired|session|account/i.test(msg) && !authRefreshAttempted;

    if (isAuthError) {
      authRefreshAttempted = true;
      try {
        const tokens = await refreshTokens();
        if (tokens?.accessToken && socketInstance) {
          currentToken = tokens.accessToken;
          socketInstance.auth = { token: tokens.accessToken };
          socketInstance.connect();
          return;
        }
      } catch {
        disconnectSocket();
        return;
      }
    }

    setStatus('error', msg);
  });

  socketInstance.on(SOCKET_EVENTS.SESSION.EXPIRED, () => {
    disconnectSocket();
    emitSessionExpired('Your session was revoked or expired. Please sign in again.');
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
  currentToken = null;
  authRefreshAttempted = false;
  setStatus('disconnected');
}

/**
 * Emit an event with a Promise-based acknowledgement timeout.
 */
export function emitWithAck(eventName, payload, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    if (!socketInstance || !socketInstance.connected) {
      const error = new Error('Not connected to real-time server.');
      error.code = 'SOCKET_DISCONNECTED';
      reject(error);
      return;
    }

    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        const error = new Error('Server acknowledgement timed out.');
        error.code = 'ACK_TIMEOUT';
        reject(error);
      }
    }, timeoutMs);

    socketInstance.emit(eventName, payload, (response) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);

      if (!response) {
        const error = new Error('Empty acknowledgement received.');
        error.code = 'EMPTY_ACK';
        reject(error);
        return;
      }

      if (response.success === false) {
        const error = new Error(response.message || 'Socket event rejected.');
        error.code = response.code || 'SOCKET_REJECTED';
        error.data = response.data || null;
        reject(error);
        return;
      }

      resolve(response);
    });
  });
}
