import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";

import * as chatController
    from "../controllers/chat.socket.controller.js";

import {
    socketHandler
} from "../utils/socketHandler.js";

export const registerChatEvents = (io, socket) => {

    socket.on(

        SOCKET_EVENTS.CHAT.SEND,

        socketHandler((payload, callback) => {

            return chatController.sendMessage(
                io,
                socket,
                payload,
                callback
            );
        })
    );
};