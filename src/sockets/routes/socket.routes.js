import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";

import {
    registerChatEvents
} from "./chat.events.js";

export const registerSocketRoutes = (io, socket) => {

    socket.on(SOCKET_EVENTS.APP.PING, () => {

        socket.emit(SOCKET_EVENTS.APP.PONG, {

            message: "Server is active",

            timestamp: new Date().toISOString()

        });
    });

    registerChatEvents(io, socket);

};