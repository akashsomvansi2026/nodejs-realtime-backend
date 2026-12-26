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

import {

    MESSAGE_TYPES

} from "../constants/location.constants.js";


// ============================================
// COMMON MESSAGE RESPONSE FORMATTER
// ============================================

export const formatMessage = (row, receiverId) => {

    const messageType =

        row.message_type || MESSAGE_TYPES.TEXT;


    return {

        id: row.id,

        conversationId: row.conversation_id,

        senderId: row.sender_id,

        receiverId,

        clientMessageId: row.client_message_id,

        message: row.message,

        messageType,

        createdAt: row.created_at,

        sequence: row.sequence,

        deliveredAt: row.delivered_at,

        readAt: row.read_at,


        // ====================================
        // MESSAGE DELIVERY STATUS
        // ====================================

        status: row.read_at

            ? "READ"

            : row.delivered_at

                ? "DELIVERED"

                : "SENT",


        // ====================================
        // ONE-TIME STATIC LOCATION
        // ====================================

        location:

            messageType === MESSAGE_TYPES.LOCATION

                ? {

                    latitude: row.location_latitude,

                    longitude: row.location_longitude,

                    accuracy: row.location_accuracy

                }

                : null,


        // ====================================
        // LIVE LOCATION SESSION REFERENCE
        // ====================================

        liveLocationSessionId:

            messageType === MESSAGE_TYPES.LIVE_LOCATION

                ? row.live_location_session_id ?? null

                : null

    };
};


// ============================================
// GET OTHER CONVERSATION PARTICIPANT
// ============================================

const otherParticipant = (

    conversation,

    userId

) =>

    conversation.user_one_id === userId

        ? conversation.user_two_id

        : conversation.user_one_id;


// ============================================
// DATABASE TRANSACTION
// ============================================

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


// ============================================
// GET CONVERSATION SNAPSHOTS
// ============================================

const snapshots = async (

    conversation,

    client

) => {

    const users = [

        conversation.user_one_id,

        conversation.user_two_id

    ];

    const result = [];

    for (const userId of users) {

        result.push({

            userId,

            conversation:

                await chatRepository.getConversationSnapshot(

                    conversation.id,

                    userId,

                    client

                )

        });
    }

    return result;
};


// ============================================
// VERIFY EXISTING TEXT MESSAGE
// ============================================

const assertMatchingTextMessage = (

    existing,

    conversation,

    senderId,

    receiverId,

    message

) => {

    if (

        !existing ||

        !conversation ||

        existing.message_type !== MESSAGE_TYPES.TEXT ||

        otherParticipant(

            conversation,

            senderId

        ) !== receiverId ||

        existing.message !== message

    ) {

        throw new AppError(

            "Client message ID already used",

            409

        );
    }
};


// ============================================
// SEND NORMAL TEXT MESSAGE
// ============================================

export const sendMessage = async (

    senderId,

    receiverId,

    message,

    clientMessageId

) => {

    // Prevent sending a message to yourself

    if (senderId === receiverId) {

        throw new AppError(

            "Cannot send message to yourself",

            400

        );
    }


    return withTransaction(async client => {


        // ====================================
        // LOCK CLIENT MESSAGE ID
        // ====================================

        await client.query(

            `
            SELECT pg_advisory_xact_lock(

                hashtextextended($1, 0)

            )
            `,

            [

                `chat-message:${senderId}:${clientMessageId.toLowerCase()}`

            ]
        );


        // ====================================
        // FIND EXISTING MESSAGE
        // ====================================

        const existing =

            await chatRepository.findMessageByClientId(

                senderId,

                clientMessageId,

                client

            );


        // ====================================
        // HANDLE DUPLICATE REQUEST
        // ====================================

        if (existing) {

            const conversation =

                await chatRepository.findConversationById(

                    existing.conversation_id,

                    senderId,

                    client

                );


            assertMatchingTextMessage(

                existing,

                conversation,

                senderId,

                receiverId,

                message

            );


            return {

                isDuplicate: true,

                message: formatMessage(

                    existing,

                    receiverId

                ),

                snapshots: []

            };
        }


        // ====================================
        // VERIFY CONTACT AUTHORIZATION
        // ====================================

        await assertCanChat(

            senderId,

            receiverId,

            client

        );


        // ====================================
        // CHECK RECEIVER ACCOUNT
        // ====================================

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


        // ====================================
        // FIND OR CREATE CONVERSATION
        // ====================================

        const conversation =

            await chatRepository.findOrCreateConversation(

                senderId,

                receiverId,

                client

            );


        // ====================================
        // SAVE MESSAGE
        // ====================================

        const savedMessage =

            await chatRepository.createMessage({

                conversationId: conversation.id,

                senderId,

                clientMessageId,

                message

            }, client);


        // ====================================
        // CONCURRENT DUPLICATE PROTECTION
        // ====================================

        if (!savedMessage) {

            const duplicate =

                await chatRepository.findMessageByClientId(

                    senderId,

                    clientMessageId,

                    client

                );

            if (

                !duplicate ||

                duplicate.conversation_id !== conversation.id

            ) {

                throw new AppError(

                    "Client message ID already used",

                    409

                );
            }


            assertMatchingTextMessage(

                duplicate,

                conversation,

                senderId,

                receiverId,

                message

            );


            return {

                isDuplicate: true,

                message: formatMessage(

                    duplicate,

                    receiverId

                ),

                snapshots: []

            };
        }


        // ====================================
        // UPDATE CONVERSATION REVISION
        // ====================================

        await chatRepository.incrementRevision(

            conversation.id,

            client

        );


        // ====================================
        // RETURN SAVED MESSAGE
        // ====================================

        return {

            isDuplicate: false,

            message: formatMessage(

                savedMessage,

                receiverId

            ),

            snapshots: await snapshots(

                conversation,

                client

            )

        };

    });
};


// ============================================
// GET USER CONVERSATIONS
// ============================================

export const getConversations = (

    userId,

    page,

    limit

) =>

    chatRepository.getUserConversations(

        userId,

        limit,

        (page - 1) * limit

    );


// ============================================
// GET TOTAL UNREAD COUNT
// ============================================

export const getUnreadCount =

    chatRepository.getUnreadCount;


// ============================================
// GET CONVERSATION MESSAGE HISTORY
// ============================================

export const getMessages = async (

    userId,

    conversationId,

    page,

    limit

) => {

    // Verify conversation membership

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


    // Load paginated message history

    const messages =

        await chatRepository.getConversationMessages(

            conversationId,

            userId,

            limit,

            (page - 1) * limit

        );


    // Convert database records into API messages

    return messages.map(row =>

        formatMessage(

            row,

            otherParticipant(

                conversation,

                row.sender_id

            )

        )

    );
};


// ============================================
// DELIVERY AND READ ACKNOWLEDGMENTS
// ============================================

export const acknowledgeReceipt = async (

    userId,

    {

        conversationId,

        messageId

    },

    mode

) =>

    withTransaction(async client => {


        // ====================================
        // LOCK CONVERSATION
        // ====================================

        const conversation =

            await chatRepository.findConversationById(

                conversationId,

                userId,

                client,

                true

            );


        if (!conversation) {

            throw new AppError(

                "Conversation not found",

                404

            );
        }


        // ====================================
        // VERIFY INCOMING MESSAGE
        // ====================================

        const boundary =

            await chatRepository.findReceiptBoundary(

                conversationId,

                messageId,

                client

            );


        if (

            !boundary ||

            boundary.sender_id !== otherParticipant(

                conversation,

                userId

            )

        ) {

            throw new AppError(

                "Incoming message not found",

                404

            );
        }


        // ====================================
        // UPDATE MESSAGE RECEIPTS
        // ====================================

        const changed =

            await chatRepository.updateReceipts(

                conversationId,

                userId,

                boundary.sequence,

                mode,

                client

            );


        // ====================================
        // UPDATE CONVERSATION REVISION
        // ====================================

        if (changed.length) {

            await chatRepository.incrementRevision(

                conversationId,

                client

            );
        }


        // ====================================
        // GET LATEST MESSAGE STATUS
        // ====================================

        const current =

            await chatRepository.findReceiptBoundary(

                conversationId,

                messageId,

                client

            );


        // ====================================
        // GET CONVERSATION SNAPSHOTS
        // ====================================

        const states = await snapshots(

            conversation,

            client

        );


        return {

            message: formatMessage(

                current,

                userId

            ),

            changedMessages: changed.map(row =>

                formatMessage(

                    row,

                    userId

                )

            ),

            snapshots: states,

            conversation:

                states.find(

                    state => state.userId === userId

                ).conversation

        };

    });