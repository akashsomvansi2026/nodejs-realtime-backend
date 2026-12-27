/**
 * Exact Socket.IO event names matching backend:
 * - src/constants/socket.events.js
 * - src/constants/location.constants.js
 */
export const SOCKET_EVENTS = Object.freeze({
  CONNECTION: Object.freeze({
    SUCCESS: 'connection:success',
    ERROR: 'socket:error',
    DISCONNECT: 'disconnect',
  }),
  APP: Object.freeze({
    PING: 'app:ping',
    PONG: 'app:pong',
  }),
  SESSION: Object.freeze({
    EXPIRED: 'session:expired',
  }),
  CHAT: Object.freeze({
    SEND: 'message:send',
    RECEIVE: 'message:receive',
    DELIVERED: 'message:delivered',
    SEEN: 'message:seen',
    READ: 'message:read',
    STATUS: 'message:status',
    CONVERSATION_READ: 'conversation:read',
    UPDATED: 'conversation:updated',
    UNREAD: 'conversation:unread',
    TYPING: 'message:typing',
  }),
  LOCATION: Object.freeze({
    UPDATE: 'location:update',
    STARTED: 'location:started',
    UPDATED: 'location:updated',
    STOPPED: 'location:stopped',
    EXPIRED: 'location:expired',
  }),
});

export const MESSAGE_TYPES = Object.freeze({
  TEXT: 'TEXT',
  LOCATION: 'LOCATION',
  LIVE_LOCATION: 'LIVE_LOCATION',
});

export const LOCATION_DURATIONS = Object.freeze({
  FIFTEEN_MINUTES: 900,
  ONE_HOUR: 3600,
  EIGHT_HOURS: 28800,
});

export const LOCATION_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  STOPPED: 'STOPPED',
  EXPIRED: 'EXPIRED',
  BLOCKED: 'BLOCKED',
  CONTACT_REVOKED: 'CONTACT_REVOKED',
  SESSION_REVOKED: 'SESSION_REVOKED',
  ACCOUNT_UNAVAILABLE: 'ACCOUNT_UNAVAILABLE',
});
