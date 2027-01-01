import { randomUUID } from "node:crypto";

export function log(level, event, fields = {}) {
    console[level](JSON.stringify({ timestamp: new Date().toISOString(), level, event, ...fields }));
}

export function errorFields(error) {
    return { name: error?.name, code: error?.code, ...(process.env.NODE_ENV !== "production" ? { message: error?.message, stack: error?.stack } : {}) };
}

export function requestContext(req, res, next) {
    req.id = randomUUID();
    res.setHeader("X-Request-Id", req.id);
    if (process.env.LOG_PROXY_DIAGNOSTICS === "true") {
        log("log", "proxy_diagnostic", { requestId: req.id, ip: req.ip, peer: req.socket.remoteAddress, forwardedFor: req.headers["x-forwarded-for"] });
    }
    next();
}
