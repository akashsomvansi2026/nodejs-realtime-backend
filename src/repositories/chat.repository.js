import { pool } from "../config/database.js";

import { randomUUID } from "node:crypto";

import {

    MESSAGE_TYPES

} from "../constants/location.constants.js";


// ============================================
// FIND OR CREATE CONVERSATION
// ============================================

export const findOrCreateConversation = async (

    senderId,

    receiverId,

    db = pool

) => {

    const result = await db.query(

        `
        INSERT INTO public.conversations (

            id,

            user_one_id,

            user_two_id

        )

        VALUES ($1, $2, $3)

        ON CONFLICT (

            user_one_id,

            user_two_id

        )

        DO UPDATE SET

            user_one_id = EXCLUDED.user_one_id

        RETURNING *
        `,

        [

            randomUUID(),

            Math.min(senderId, receiverId),

            Math.max(senderId, receiverId)

        ]
    );

    return result.rows[0];
};


// ============================================
// CREATE NORMAL TEXT MESSAGE
// ============================================

export const createMessage = async (

    {

        conversationId,

        senderId,

        clientMessageId,

        message

    },

    db = pool

) => {

    const result = await db.query(

        `
        INSERT INTO public.messages (

            id,

            conversation_id,

            sender_id,

            client_message_id,

            message,

            message_type

        )

        VALUES ($1, $2, $3, $4, $5, $6)

        ON CONFLICT (

            sender_id,

            client_message_id

        )

        DO NOTHING

        RETURNING *
        `,

        [

            randomUUID(),

            conversationId,

            senderId,

            clientMessageId,

            message,

            MESSAGE_TYPES.TEXT

        ]
    );

    return result.rows[0] ?? null;
};


// ============================================
// FIND MESSAGE BY CLIENT MESSAGE ID
// ============================================

export const findMessageByClientId = async (

    senderId,

    clientMessageId,

    db = pool

) => {

    const result = await db.query(

        `
        SELECT

            m.*,

            l.id AS live_location_session_id

        FROM public.messages m

        LEFT JOIN public.live_location_sessions l

            ON l.message_id = m.id

            AND m.message_type = 'LIVE_LOCATION'

        WHERE m.sender_id = $1

        AND m.client_message_id = $2
        `,

        [

            senderId,

            clientMessageId

        ]
    );

    return result.rows[0] ?? null;
};


// ============================================
// FIND CONVERSATION WITH MEMBERSHIP CHECK
// ============================================

export const findConversationById = async (

    conversationId,

    userId,

    db = pool,

    lock = false

) => {

    const result = await db.query(

        `
        SELECT *

        FROM public.conversations

        WHERE id = $1

        AND $2 IN (

            user_one_id,

            user_two_id

        )

        ${lock ? "FOR UPDATE" : ""}
        `,

        [

            conversationId,

            userId

        ]
    );

    return result.rows[0] ?? null;
};


// ============================================
// COMMON CONVERSATION SELECT QUERY
// ============================================

const conversationSelect = `

    SELECT

        c.id,

        c.created_at,

        c.receipt_revision AS "revision",

        u.id AS receiver_id,

        u.name AS receiver_name,

        m.message AS last_message,

        m.message_type AS last_message_type,

        m.created_at AS last_message_at,

        m.id AS last_message_id,

        m.sequence AS last_message_sequence,

        (
            SELECT COUNT(*)::integer

            FROM public.messages

            WHERE conversation_id = c.id

            AND sender_id <> $1

            AND read_at IS NULL

        ) AS "unreadCount"


    FROM public.conversations c


    JOIN public.users u

        ON u.id = CASE

            WHEN c.user_one_id = $1

            THEN c.user_two_id

            ELSE c.user_one_id

        END


    LEFT JOIN LATERAL (

        SELECT

            id,

            sequence,

            message,

            message_type,

            created_at

        FROM public.messages

        WHERE conversation_id = c.id

        ORDER BY sequence DESC

        LIMIT 1

    ) m ON TRUE


    WHERE $1 IN (

        c.user_one_id,

        c.user_two_id

    )

`;


// ============================================
// GET USER CONVERSATIONS
// ============================================

export const getUserConversations = async (

    userId,

    limit,

    offset

) => {

    const result = await pool.query(

        `
        ${conversationSelect}

        ORDER BY

            m.sequence DESC NULLS LAST,

            c.created_at DESC,

            c.id DESC

        LIMIT $2 OFFSET $3
        `,

        [

            userId,

            limit,

            offset

        ]
    );

    return result.rows;
};


// ============================================
// GET SINGLE CONVERSATION SNAPSHOT
// ============================================

export const getConversationSnapshot = async (

    conversationId,

    userId,

    db

) => {

    const result = await db.query(

        `
        ${conversationSelect}

        AND c.id = $2
        `,

        [

            userId,

            conversationId

        ]
    );

    return result.rows[0];
};


// ============================================
// GET CONVERSATION MESSAGE HISTORY
// ============================================

export const getConversationMessages = async (

    conversationId,

    userId,

    limit,

    offset

) => {

    const result = await pool.query(

        `
        SELECT

            m.*,

            l.id AS live_location_session_id

        FROM public.messages m

        JOIN public.conversations c

            ON c.id = m.conversation_id

        LEFT JOIN public.live_location_sessions l

            ON l.message_id = m.id

            AND m.message_type = 'LIVE_LOCATION'

        WHERE m.conversation_id = $1

        AND $2 IN (

            c.user_one_id,

            c.user_two_id

        )

        ORDER BY m.sequence DESC

        LIMIT $3 OFFSET $4
        `,

        [

            conversationId,

            userId,

            limit,

            offset

        ]
    );

    return result.rows;
};


// ============================================
// GET TOTAL UNREAD MESSAGE COUNT
// ============================================

export const getUnreadCount = async (

    userId

) => {

    const result = await pool.query(

        `
        SELECT

            COUNT(*)::integer AS "unreadCount"

        FROM public.conversations c

        JOIN public.messages m

            ON m.conversation_id = c.id

        WHERE $1 IN (

            c.user_one_id,

            c.user_two_id

        )

        AND m.sender_id <> $1

        AND m.read_at IS NULL
        `,

        [

            userId

        ]
    );

    return result.rows[0];
};


// ============================================
// FIND MESSAGE FOR DELIVERY / READ RECEIPT
// ============================================

export const findReceiptBoundary = async (

    conversationId,

    messageId,

    db

) => {

    const result = await db.query(

        `
        SELECT

            m.*,

            l.id AS live_location_session_id

        FROM public.messages m

        LEFT JOIN public.live_location_sessions l

            ON l.message_id = m.id

            AND m.message_type = 'LIVE_LOCATION'

        WHERE m.conversation_id = $1

        AND m.id = $2
        `,

        [

            conversationId,

            messageId

        ]
    );

    return result.rows[0] ?? null;
};


// ============================================
// UPDATE DELIVERY AND READ RECEIPTS
// ============================================

export const updateReceipts = async (

    conversationId,

    userId,

    sequence,

    mode,

    db

) => {

    if (

        !["delivered", "read", "conversation"]
            .includes(mode)

    ) {

        throw new Error(
            "Invalid receipt mode"
        );
    }


    const deliveryOnly = mode === "delivered";


    const comparison =

        mode === "conversation"

            ? "<="

            : "=";


    const result = await db.query(

        `
        WITH changed AS (

            UPDATE public.messages

            SET

                delivered_at = COALESCE(

                    delivered_at,

                    statement_timestamp()

                )

                ${deliveryOnly

                    ? ""

                    : `,

                    read_at = GREATEST(

                        COALESCE(

                            delivered_at,

                            statement_timestamp()

                        ),

                        statement_timestamp()

                    )`

                }

            WHERE conversation_id = $1

            AND sender_id <> $2

            AND sequence ${comparison} $3

            AND ${deliveryOnly

                ? "delivered_at"

                : "read_at"

            } IS NULL

            RETURNING *

        )

        SELECT

            changed.*,

            l.id AS live_location_session_id

        FROM changed

        LEFT JOIN public.live_location_sessions l

            ON l.message_id = changed.id

            AND changed.message_type = 'LIVE_LOCATION'
        `,

        [

            conversationId,

            userId,

            sequence

        ]
    );

    return result.rows;
};


// ============================================
// INCREMENT CONVERSATION REVISION
// ============================================

export const incrementRevision = async (

    conversationId,

    db

) => {

    await db.query(

        `
        UPDATE public.conversations

        SET receipt_revision =

            receipt_revision + 1

        WHERE id = $1
        `,

        [

            conversationId

        ]
    );
};