import { pool } from "../config/database.js";

import { AppError } from "../utils/AppError.js";

import * as chatRepository
    from "../repositories/chat.repository.js";

import {
    findUserById
} from "../repositories/auth.repository.js";
import {
    assertCanChat
} from "./contact.service.js";

const formatMessage = (row, receiverId) => ({

    id: row.id,

    conversationId: row.conversation_id,

    senderId: row.sender_id,

    receiverId,

    clientMessageId: row.client_message_id,

    message: row.message,

    createdAt: row.created_at

});

export const sendMessage = async (
    senderId,
    receiverId,
    message,
    clientMessageId
) => {

    if (senderId === receiverId) {

        throw new AppError(
            "Cannot send message to yourself",
            400
        );
    }

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        // NEW: Contact and block authorization
        await assertCanChat(
            senderId,
            receiverId,
            client
        );

        // Existing receiver validation
        const receiver = await findUserById(
            receiverId,
            client
        );

        if (!receiver?.is_active) {

            throw new AppError(
                "Receiver unavailable",
                404
            );
        }

        // Existing conversation management
        const conversation =
            await chatRepository.findOrCreateConversation(
                senderId,
                receiverId,
                client
            );

        // Existing database persistence
        let savedMessage =
            await chatRepository.createMessage(
                {
                    conversationId: conversation.id,
                    senderId,
                    clientMessageId,
                    message
                },
                client
            );

        const isDuplicate = !savedMessage;

        // Existing duplicate prevention
        if (isDuplicate) {

            savedMessage =
                await chatRepository.findMessageByClientId(
                    senderId,
                    clientMessageId,
                    client
                );

            if (
                !savedMessage ||
                savedMessage.conversation_id !==
                    conversation.id ||
                savedMessage.message !== message
            ) {

                throw new AppError(
                    "Client message ID already used",
                    409
                );
            }
        }

        await client.query("COMMIT");

        return {

            isDuplicate,

            message: formatMessage(
                savedMessage,
                receiverId
            )
        };

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();
    }
};
export const getConversations = async (
    userId,
    page,
    limit
) => {

    const offset = (page - 1) * limit;

    return chatRepository.getUserConversations(
        userId,
        limit,
        offset
    );
};

export const getMessages = async (
    userId,
    conversationId,
    page,
    limit
) => {

    const conversation =
        await chatRepository.findConversationById(
            conversationId,
            userId
        );

    if (!conversation) {

        throw new AppError(
            "Conversation not found",
            404
        );
    }

    const offset = (page - 1) * limit;

    const messages =
        await chatRepository.getConversationMessages(
            conversationId,
            userId,
            limit,
            offset
        );

    const receiverId =
        conversation.user_one_id === userId
            ? conversation.user_two_id
            : conversation.user_one_id;

    return messages.map(row =>
        formatMessage(
            row,
            row.sender_id === userId
                ? receiverId
                : userId
        )
    );
};