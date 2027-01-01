import "dotenv/config";
import { createServer } from "node:http";
import { log, errorFields } from "./utils/logger.js";

let httpServer;
let pool;
let io;
let stopLocationJob;
let stopDeviceNotificationJob;
let markDraining;
let metricsTimer;
let shuttingDown = false;

async function shutdown(exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    markDraining?.();
    clearInterval(metricsTimer);
    log("log", "shutdown_started", { exitCode });
    const deadline = setTimeout(() => {
        log("error", "shutdown_timeout");
        process.exit(1);
    }, 25000);
    try {
        const closeServer = io
            ? new Promise(resolve => io.close(resolve))
            : httpServer?.listening ? new Promise(resolve => httpServer.close(resolve)) : Promise.resolve();
        await Promise.all([closeServer, stopLocationJob?.(), stopDeviceNotificationJob?.()]);
        await pool?.end();
        log("log", "shutdown_completed", { exitCode });
    } catch (error) {
        log("error", "shutdown_failed", errorFields(error));
        exitCode = 1;
    } finally {
        clearTimeout(deadline);
        process.exit(exitCode);
    }
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
process.on("unhandledRejection", error => {
    log("error", "unhandled_rejection", errorFields(error));
    void shutdown(1);
});
process.on("uncaughtException", error => {
    log("error", "uncaught_exception", errorFields(error));
    process.exit(1);
});

async function startServer() {
    try {
        const port = Number(process.env.PORT || 5000);
        if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
        const { default: app } = await import("./app.js");
        ({ pool } = await import("./config/database.js"));
        ({ markDraining } = await import("./middlewares/health.middleware.js"));
        const { initializeDatabase } = await import("./database/initialize.js");
        const { initializeSocket } = await import("./sockets/index.js");
        const { startLocationExpiryJob } = await import("./jobs/locationExpiry.job.js");
        const { startDeviceNotificationJob } = await import("./jobs/deviceNotification.job.js");
        await initializeDatabase();
        if (shuttingDown) return;
        httpServer = createServer(app);
        io = initializeSocket(httpServer);
        httpServer.on("error", error => {
            log("error", "http_server_error", errorFields(error));
            void shutdown(1);
        });
        httpServer.listen(port, "0.0.0.0", () => {
            if (shuttingDown) return;
            log("log", "server_listening", { port, trustProxy: app.get("trust proxy") });
            stopLocationJob = startLocationExpiryJob(io);
            stopDeviceNotificationJob = startDeviceNotificationJob();
            metricsTimer = setInterval(() => {
                const { rss, heapUsed, heapTotal, external } = process.memoryUsage();
                log("log", "runtime_metrics", { rss, heapUsed, heapTotal, external, sockets: io.engine.clientsCount, poolTotal: pool.totalCount, poolIdle: pool.idleCount, poolWaiting: pool.waitingCount });
            }, 60000);
            metricsTimer.unref();
        });
    } catch (error) {
        log("error", "startup_failed", errorFields(error));
        await shutdown(1);
    }
}

void startServer();
