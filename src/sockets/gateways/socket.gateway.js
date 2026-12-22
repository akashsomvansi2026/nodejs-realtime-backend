import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";

import {
    SOCKET_ROOMS
} from "../../constants/socket.rooms.js";

import {
    registerSocketRoutes
} from "../routes/socket.routes.js";

import {
    registerSocketRateLimit
} from "../middlewares/socket.rateLimit.js";

import {
    registerSocketSession
} from "../middlewares/socket.session.js";

export const socketGateway = async (io, socket) => {

    const userId = socket.data.user.id;

    registerSocketRateLimit(socket);

    registerSocketSession(socket);

    socket.on("error", () => {

        socket.emit(SOCKET_EVENTS.CONNECTION.ERROR, {

            message: "Event rejected"

        });
    });

    socket.on("disconnect", (reason) => {

        console.log(
            `User disconnected: ${userId}, ${reason}`
        );
    });

    await socket.join(
        SOCKET_ROOMS.user(userId)
    );

    if (!socket.connected) return;

    registerSocketRoutes(io, socket);

    console.log(`User connected: ${userId}`);

    socket.emit(SOCKET_EVENTS.CONNECTION.SUCCESS, {

        success: true,

        message: "WebSocket connected successfully",

        socketId: socket.id,

        userId

    });
};