import { SOCKET_EVENTS } from "../../constants/socket.events.js";
import { SOCKET_ROOMS } from "../../constants/socket.rooms.js";

export const emitMessage = (io, message) => {
    io.to(SOCKET_ROOMS.user(message.receiverId)).emit(SOCKET_EVENTS.CHAT.RECEIVE, message);
    io.to(SOCKET_ROOMS.user(message.senderId)).emit(SOCKET_EVENTS.CHAT.STATUS, message);
};

export const emitConversationUpdates = (io, snapshots) => {
    for (const { userId, conversation } of snapshots) {
        const room = io.to(SOCKET_ROOMS.user(userId));
        room.emit(SOCKET_EVENTS.CHAT.UPDATED, conversation);
        room.emit(SOCKET_EVENTS.CHAT.UNREAD, {
            conversationId: conversation.id,
            unreadCount: conversation.unreadCount,
            revision: conversation.revision
        });
    }
};

export const emitReceipts = (io, result) => {
    if (!result.changedMessages.length) return;

    for (const message of result.changedMessages) {
        io.to(SOCKET_ROOMS.user(message.senderId))
            .to(SOCKET_ROOMS.user(message.receiverId))
            .emit(SOCKET_EVENTS.CHAT.STATUS, message);
    }
    emitConversationUpdates(io, result.snapshots);
};
