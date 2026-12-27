import "dotenv/config";

const normalizeOrigin = (value) =>
    String(value || "")
        .trim()
        .replace(/\/+$/, "");

const allowedOrigins = (
    process.env.SOCKET_ALLOWED_ORIGINS ||
    process.env.CORS_ALLOWED_ORIGINS ||
    ""
)
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

const isSameOriginRequest = (req, origin) => {
    try {
        const originUrl = new URL(origin);
        const forwardedHost = String(req.headers["x-forwarded-host"] || "")
            .split(",")[0]
            .trim();
        const requestHost = (forwardedHost || req.headers.host || "").trim();
        return Boolean(requestHost) && originUrl.host === requestHost;
    } catch {
        return false;
    }
};

export const socketConfig = {

    cors: {
        origin: (origin, callback) => {
            if (!origin) {
                return callback(null, true);
            }
            return callback(null, allowedOrigins.includes(normalizeOrigin(origin)));
        },
        methods: ["GET", "POST"],
        credentials: false
    },

    allowRequest: (req, callback) => {
        const origin = req.headers.origin;

        // Allow non-browser clients (e.g. Flutter mobile), same-origin web app, and configured origins
        if (
            !origin ||
            isSameOriginRequest(req, origin) ||
            allowedOrigins.includes(normalizeOrigin(origin))
        ) {
            return callback(null, true);
        }

        return callback(null, false);
    },

    transports: ["websocket", "polling"],

    pingInterval: 25000,

    pingTimeout: 20000,

    maxHttpBufferSize: 100 * 1024

};
