import "dotenv/config";

import { createServer } from "node:http";

import app from "./app.js";

import {
    pool,
    connectDB
} from "./config/database.js";

import {
    initializeDatabase
} from "./database/initialize.js";

import {
    initializeSocket
} from "./sockets/index.js";

const PORT = Number(process.env.PORT || 5000);

const httpServer = createServer(app);

let io;
let shuttingDown = false;

const startServer = async () => {

    try {

        await connectDB();

        await initializeDatabase();

        io = initializeSocket(httpServer);

        httpServer.once("error", async (error) => {

            console.error("Server error:", error.message);

            await pool.end();

            process.exit(1);
        });

        httpServer.listen(PORT, "0.0.0.0", () => {

            console.log(
                `Server running on port ${PORT}`
            );

            console.log(
                `REST API: http://localhost:${PORT}`
            );

            console.log(
                `Socket.IO: http://localhost:${PORT}`
            );

            if (process.env.SWAGGER_ENABLED === "true") {

                console.log(
                    `Swagger: http://localhost:${PORT}/swagger`
                );
            }
        });

    } catch (error) {

        console.error(
            "Server startup failed:",
            error.message
        );

        await pool.end();

        process.exit(1);
    }
};

const shutdown = async () => {

    if (shuttingDown) return;

    shuttingDown = true;

    console.log("Shutting down server...");

    const timeout = setTimeout(() => {

        process.exit(1);

    }, 10000);

    try {

        if (io) {

            await new Promise(resolve => {
                io.close(resolve);
            });

        } else if (httpServer.listening) {

            await new Promise(resolve => {
                httpServer.close(resolve);
            });
        }

        await pool.end();

        clearTimeout(timeout);

        process.exit(0);

    } catch {

        process.exit(1);
    }
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();