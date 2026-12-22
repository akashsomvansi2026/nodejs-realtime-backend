import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";

import {
    SOCKET_ROOMS
} from "../../constants/socket.rooms.js";

export const emitMessage = (io, message) => {

    io.to(
        SOCKET_ROOMS.user(message.receiverId)
    ).emit(

        SOCKET_EVENTS.CHAT.RECEIVE,

        message
    );
};