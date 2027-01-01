import "dotenv/config";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import deviceRoutes from "./routes/device.routes.js";
import familyRoutes from "./routes/family.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import { configureProxy } from "./config/proxy.config.js";
import { requestContext } from "./utils/logger.js";
import { liveness, readiness } from "./middlewares/health.middleware.js";
import contactRoutes from "./routes/contact.routes.js";
import locationRoutes
    from "./routes/location.routes.js";
    
import {
    generateSwagger
} from "./config/swagger.config.js";

import {
    registerRoute
} from "./utils/registerRoute.js";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";

import {
    apiLimiter
} from "./middlewares/rateLimit.middleware.js";

import {
    notFound
} from "./middlewares/notFound.middleware.js";

import {
    errorHandler
} from "./middlewares/error.middleware.js";

const app = express();
configureProxy(app);
app.use(requestContext);

app.disable("x-powered-by");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistPath = path.resolve(__dirname, "../frontend/dist");

const allowedCorsOrigins = (
    process.env.CORS_ALLOWED_ORIGINS ||
    process.env.SOCKET_ALLOWED_ORIGINS ||
    ""
)
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedCorsOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false
};

// Swagger
if (process.env.SWAGGER_ENABLED === "true") {

    app.get("/swagger.json", helmet(), (req, res) => {

        res.set("Cache-Control", "no-store");

        res.json(generateSwagger());
    });

    app.use(

        "/swagger",

        helmet({
            contentSecurityPolicy: {
                directives: {
                    "script-src": ["'self'"],
                    "style-src": [
                        "'self'",
                        "'unsafe-inline'"
                    ],
                    "upgrade-insecure-requests": null
                }
            }
        }),

        swaggerUi.serve,

        swaggerUi.setup(null, {

            customSiteTitle: "Backend API Documentation",

            swaggerOptions: {

                url: "/swagger.json",

                persistAuthorization: false,

                displayRequestDuration: true,

                docExpansion: "none",

                filter: true,

                validatorUrl: null
            }
        })
    );
}

app.use(helmet({ contentSecurityPolicy: { directives: {
    "connect-src": ["'self'", "https://firebaseinstallations.googleapis.com", "https://fcmregistrations.googleapis.com", "https://fcm.googleapis.com"],
    "img-src": ["'self'", "data:", "https://*.tile.openstreetmap.org"],
    "worker-src": ["'self'"]
} } }));

app.use(cors(corsOptions));

app.get("/health/live", liveness);
app.get("/health/ready", readiness);

app.use(express.json({
    limit: "100kb"
}));

// Health API
registerRoute(app, {

    method: "get",
    basePath: "",
    path: "/api/v1/health",
    tag: "Health",
    summary: "Database health check",

    handler: readiness
});

app.use("/api", (req, res, next) => {
    if (req.method === "POST" && /^\/v1\/devices\/[0-9a-f-]{36}\/positions\/?$/i.test(req.path)) return next();
    return apiLimiter(req, res, next);
});

// API status endpoint (moved from / so React frontend serves at root)
registerRoute(app, {

    method: "get",
    basePath: "",
    path: "/api",
    tag: "Health",
    summary: "Backend status",

    handler: (req, res) => {

        res.json({
            success: true,
            message: "Backend API is running"
        });
    }
});

app.use("/api/v1/auth", authRoutes);

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/families", familyRoutes);
app.use("/api/v1/devices", deviceRoutes);

app.use("/api/v1/contacts", contactRoutes);

app.use("/api/v1/locations", locationRoutes);

// Legacy /web/* redirects to root frontend routes (301 permanent)
app.get(/^\/web(?:\/(.*))?$/, (req, res, next) => {
    const rawSubPath = req.params[0] || "";
    const normalizedPath = `/${rawSubPath.replace(/^\/+/, "")}`;

    // Never redirect API, Socket.IO, or Swagger paths
    if (
        normalizedPath.startsWith("/api/") ||
        normalizedPath === "/api" ||
        normalizedPath.startsWith("/socket.io/") ||
        normalizedPath === "/socket.io" ||
        normalizedPath.startsWith("/swagger/") ||
        normalizedPath === "/swagger" ||
        normalizedPath === "/swagger.json"
    ) {
        return next();
    }

    // Prevent open redirects (disallow protocol-relative // or backslashes)
    if (normalizedPath.startsWith("//") || normalizedPath.includes("\\")) {
        return res.redirect(301, "/");
    }

    const queryIndex = req.originalUrl.indexOf("?");
    const queryString = queryIndex !== -1 ? req.originalUrl.slice(queryIndex) : "";
    return res.redirect(301, `${normalizedPath}${queryString}`);
});

// Serve built React frontend at root / when dist exists
if (fs.existsSync(frontendDistPath)) {
    app.use(express.static(frontendDistPath));

    // Express 5 compatible SPA fallback: never intercept API, Socket.IO, Swagger, or missing assets
    app.get(/^(?!\/(?:api|socket\.io|swagger)(?:\/|$)|\/swagger\.json$).*/, (req, res, next) => {
        // Let missing static assets (paths with file extensions) fall through to 404
        if (path.extname(req.path)) {
            return next();
        }
        return res.sendFile(path.join(frontendDistPath, "index.html"));
    });
}

app.use(notFound);

app.use(errorHandler);

export default app;
