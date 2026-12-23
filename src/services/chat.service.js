import { pool } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import * as chatRepository from "../repositories/chat.repository.js";
import { findUserById } from "../repositories/auth.repository.js";
import { assertCanChat } from "./contact.service.js";

const formatMessage = (row, receiverId) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    receiverId,
    clientMessageId: row.client_message_id,
    message: row.message,
    createdAt: row.created_at,
    sequence: row.sequence,
    deliveredAt: row.delivered_at,
    readAt: row.read_at,
    status: row.read_at ? "READ" : row.delivered_at ? "DELIVERED" : "SENT"
});

const otherParticipant = (conversation, userId) =>
    conversation.user_one_id === userId ? conversation.user_two_id : conversation.user_one_id;

const withTransaction = async (work) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const result = await work(client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const snapshots = async (conversation, client) => {
    const users = [conversation.user_one_id, conversation.user_two_id];
    const result = [];
    for (const userId of users) {
        result.push({
            userId,
            conversation: await chatRepository.getConversationSnapshot(conversation.id, userId, client)
        });
    }
    return result;
};

export const sendMessage = async (senderId, receiverId, message, clientMessageId) => {
    if (senderId === receiverId) {
        throw new AppError("Cannot send message to yourself", 400);
    }

    return withTransaction(async client => {
        // Serialize reuse of a client ID even when requests target different recipients.
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
            [`chat-message:${senderId}:${clientMessageId.toLowerCase()}`]);

        const existing = await chatRepository.findMessageByClientId(senderId, clientMessageId, client);
        if (existing) {
            const conversation = await chatRepository.findConversationById(existing.conversation_id, senderId, client);
            if (!conversation || otherParticipant(conversation, senderId) !== receiverId || existing.message !== message) {
                throw new AppError("Client message ID already used", 409);
            }
            return { isDuplicate: true, message: formatMessage(existing, receiverId), snapshots: [] };
        }

        await assertCanChat(senderId, receiverId, client);
        const receiver = await findUserById(receiverId, client);
        if (!receiver?.is_active) {
            throw new AppError("Receiver unavailable", 404);
        }

        const conversation = await chatRepository.findOrCreateConversation(senderId, receiverId, client);
        const savedMessage = await chatRepository.createMessage({
            conversationId: conversation.id, senderId, clientMessageId, message
        }, client);
        if (!savedMessage) {
            // Also protect against a duplicate created by an older server during rollout.
            const existing = await chatRepository.findMessageByClientId(senderId, clientMessageId, client);
            if (existing?.conversation_id !== conversation.id || existing.message !== message) {
                throw new AppError("Client message ID already used", 409);
            }
            return { isDuplicate: true, message: formatMessage(existing, receiverId), snapshots: [] };
        }
        await chatRepository.incrementRevision(conversation.id, client);
        return {
            isDuplicate: false,
            message: formatMessage(savedMessage, receiverId),
            snapshots: await snapshots(conversation, client)
        };
    });
};

export const getConversations = (userId, page, limit) =>
    chatRepository.getUserConversations(userId, limit, (page - 1) * limit);

export const getUnreadCount = chatRepository.getUnreadCount;

export const getMessages = async (userId, conversationId, page, limit) => {
    const conversation = await chatRepository.findConversationById(conversationId, userId);
    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }
    const messages = await chatRepository.getConversationMessages(conversationId, userId, limit, (page - 1) * limit);
    return messages.map(row => formatMessage(row, otherParticipant(conversation, row.sender_id)));
};

export const acknowledgeReceipt = async (userId, { conversationId, messageId }, mode) =>
    withTransaction(async client => {
        // The same row lock is held while inserting messages in this conversation.
        const conversation = await chatRepository.findConversationById(conversationId, userId, client, true);
        if (!conversation) {
            throw new AppError("Conversation not found", 404);
        }
        const boundary = await chatRepository.findReceiptBoundary(conversationId, messageId, client);
        if (!boundary || boundary.sender_id !== otherParticipant(conversation, userId)) {
            throw new AppError("Incoming message not found", 404);
        }

        const changed = await chatRepository.updateReceipts(conversationId, userId, boundary.sequence, mode, client);
        if (changed.length) {
            await chatRepository.incrementRevision(conversationId, client);
        }
        const current = await chatRepository.findReceiptBoundary(conversationId, messageId, client);
        const states = await snapshots(conversation, client);
        return {
            message: formatMessage(current, userId),
            changedMessages: changed.map(row => formatMessage(row, userId)),
            snapshots: states,
            conversation: states.find(state => state.userId === userId).conversation
        };
    });
