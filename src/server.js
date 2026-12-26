import "dotenv/config";

import {
    createServer
} from "node:http";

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

import {
    startLocationExpiryJob
} from "./jobs/locationExpiry.job.js";


const PORT = Number(
    process.env.PORT || 5000
);


const httpServer = createServer(app);


let io;

let stopLocationJob = null;

let shuttingDown = false;


// ============================================
// START SERVER
// ============================================

const startServer = async () => {

    try {

        // Connect with PostgreSQL
        await connectDB();


        // Execute database migrations
        await initializeDatabase();


        if (shuttingDown) {

            return;
        }


        // Initialize Socket.IO
        io = initializeSocket(
            httpServer
        );


        httpServer.once("error", error => {

            console.error(

                "Server error:",

                error.message
            );

            void shutdown(1);
        });


        // Start HTTP server
        httpServer.listen(

            PORT,

            "0.0.0.0",

            () => {

                if (shuttingDown) {

                    return;
                }


                console.log(
                    `Server running on port ${PORT}`
                );

                console.log(
                    `REST API: http://localhost:${PORT}`
                );

                console.log(
                    `Socket.IO: http://localhost:${PORT}`
                );


                if (
                    process.env.SWAGGER_ENABLED === "true"
                ) {

                    console.log(
                        `Swagger: http://localhost:${PORT}/swagger`
                    );
                }


                // Start automatic location cleanup worker
                stopLocationJob = startLocationExpiryJob(

                    io,

                    {
                        intervalMs: 60000
                    }
                );
            }
        );

    } catch (error) {

        console.error(

            "Server startup failed:",

            error.message
        );

        await shutdown(1);
    }
};


// ============================================
// GRACEFUL SHUTDOWN
// ============================================

const shutdown = async (
    exitCode = 0
) => {

    if (shuttingDown) {

        return;
    }


    shuttingDown = true;


    console.log(
        "Shutting down server..."
    );


    const timeout = setTimeout(() => {

        console.error(
            "Graceful shutdown timed out"
        );

        process.exit(1);

    }, 10000);


    try {

        // Stop background worker first
        if (stopLocationJob) {

            await stopLocationJob();
        }


        // Close Socket.IO and attached HTTP server
        if (io) {

            await new Promise(resolve => {

                io.close(resolve);
            });

        } else if (httpServer.listening) {

            await new Promise(resolve => {

                httpServer.close(resolve);
            });
        }


        // Close database connections
        await pool.end();


        clearTimeout(timeout);


        console.log(
            "Server shutdown completed"
        );


        process.exit(exitCode);

    } catch {

        clearTimeout(timeout);

        process.exit(1);
    }
};


// ============================================
// PROCESS SIGNALS
// ============================================

process.on("SIGINT", () => {

    void shutdown();
});


process.on("SIGTERM", () => {

    void shutdown();
});


// Start application
startServer();