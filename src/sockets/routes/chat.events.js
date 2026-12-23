import { SOCKET_EVENTS } from "../../constants/socket.events.js";
import * as chatController from "../controllers/chat.socket.controller.js";
import { socketHandler } from "../utils/socketHandler.js";

export const registerChatEvents = (io, socket) => {
    socket.on(SOCKET_EVENTS.CHAT.SEND, socketHandler((payload, callback) =>
        chatController.sendMessage(io, socket, payload, callback)
    ));

    for (const [event, mode] of [
        [SOCKET_EVENTS.CHAT.DELIVERED, "delivered"],
        [SOCKET_EVENTS.CHAT.READ, "read"],
        [SOCKET_EVENTS.CHAT.SEEN, "read"],
        [SOCKET_EVENTS.CHAT.CONVERSATION_READ, "conversation"]
    ]) {
        socket.on(event, socketHandler((payload, callback) =>
            chatController.acknowledgeReceipt(io, socket, payload, callback, mode)
        ));
    }
};
