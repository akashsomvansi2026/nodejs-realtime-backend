import "dotenv/config";

const allowedOrigins = (
    process.env.SOCKET_ALLOWED_ORIGINS || ""
)
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

export const socketConfig = {

    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: false
    },

    allowRequest: (req, callback) => {

        const origin = req.headers.origin;

        callback(
            null,
            !origin || allowedOrigins.includes(origin)
        );
    },

    transports: ["websocket", "polling"],

    pingInterval: 25000,

    pingTimeout: 20000,

    maxHttpBufferSize: 100 * 1024

};