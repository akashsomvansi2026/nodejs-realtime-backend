export const SOCKET_EVENTS = Object.freeze({

    CONNECTION: {
        SUCCESS: "connection:success",
        ERROR: "socket:error",
        DISCONNECT: "disconnect"
    },

    APP: {
        PING: "app:ping",
        PONG: "app:pong"
    },

    SESSION: {
        EXPIRED: "session:expired"
    },

    CHAT: {
        SEND: "message:send",
        RECEIVE: "message:receive",
        DELIVERED: "message:delivered",
        SEEN: "message:seen",
        TYPING: "message:typing"
    },

    PRESENCE: {
        ONLINE: "user:online",
        OFFLINE: "user:offline"
    }

});