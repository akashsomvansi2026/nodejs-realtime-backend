import { Server } from "socket.io";

import {
    socketConfig
} from "../config/socket.config.js";

import {
    socketAuth
} from "./middlewares/socket.auth.js";

import {
    socketGateway
} from "./gateways/socket.gateway.js";

let io;

export const initializeSocket = (httpServer) => {

    if (io) {
        return io;
    }

    io = new Server(httpServer, socketConfig);

    io.use(socketAuth);

    io.on("connection", (socket) => {

        socketGateway(io, socket).catch(error => {

            console.error(
                "Socket gateway error:",
                error.message
            );

            socket.disconnect(true);
        });
    });

    console.log(
        "Socket.IO initialized successfully"
    );

    return io;
};

export const getIO = () => {

    if (!io) {

        throw new Error(
            "Socket.IO has not been initialized"
        );
    }

    return io;
};