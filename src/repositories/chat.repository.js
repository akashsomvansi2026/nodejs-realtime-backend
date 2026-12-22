import { pool } from "../config/database.js";

import { randomUUID } from "node:crypto";

export const findOrCreateConversation = async (
    senderId,
    receiverId,
    db = pool
) => {

    const userOneId = Math.min(
        senderId,
        receiverId
    );

    const userTwoId = Math.max(
        senderId,
        receiverId
    );

    const result = await db.query(

        `INSERT INTO public.conversations (
            id,
            user_one_id,
            user_two_id
        )
        VALUES ($1, $2, $3)

        ON CONFLICT (user_one_id, user_two_id)
        DO UPDATE SET
            user_one_id = EXCLUDED.user_one_id

        RETURNING *`,

        [
            randomUUID(),
            userOneId,
            userTwoId
        ]
    );

    return result.rows[0];
};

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

        `INSERT INTO public.messages (
            id,
            conversation_id,
            sender_id,
            client_message_id,
            message
        )

        VALUES ($1, $2, $3, $4, $5)

        ON CONFLICT (
            sender_id,
            client_message_id
        )
        DO NOTHING

        RETURNING *`,

        [
            randomUUID(),
            conversationId,
            senderId,
            clientMessageId,
            message
        ]
    );

    return result.rows[0] ?? null;
};

export const findMessageByClientId = async (
    senderId,
    clientMessageId,
    db = pool
) => {

    const result = await db.query(

        `SELECT *
         FROM public.messages
         WHERE sender_id = $1
         AND client_message_id = $2`,

        [senderId, clientMessageId]
    );

    return result.rows[0] ?? null;
};

export const findConversationById = async (
    conversationId,
    userId
) => {

    const result = await pool.query(

        `SELECT *
         FROM public.conversations
         WHERE id = $1
         AND (
             user_one_id = $2
             OR user_two_id = $2
         )`,

        [conversationId, userId]
    );

    return result.rows[0] ?? null;
};

export const getUserConversations = async (
    userId,
    limit,
    offset
) => {

    const result = await pool.query(

        `SELECT
            c.id,
            c.created_at,

            u.id AS receiver_id,
            u.name AS receiver_name,

            m.message AS last_message,
            m.created_at AS last_message_at

         FROM public.conversations c

         JOIN public.users u
         ON u.id = CASE
             WHEN c.user_one_id = $1
             THEN c.user_two_id
             ELSE c.user_one_id
         END

         LEFT JOIN LATERAL (
             SELECT message, created_at
             FROM public.messages
             WHERE conversation_id = c.id
             ORDER BY created_at DESC, id DESC
             LIMIT 1
         ) m ON TRUE

         WHERE c.user_one_id = $1
            OR c.user_two_id = $1

         ORDER BY
            COALESCE(
                m.created_at,
                c.created_at
            ) DESC,
            c.id DESC

         LIMIT $2 OFFSET $3`,

        [userId, limit, offset]
    );

    return result.rows;
};

export const getConversationMessages = async (
    conversationId,
    userId,
    limit,
    offset
) => {

    const result = await pool.query(

        `SELECT m.*
         FROM public.messages m

         JOIN public.conversations c
         ON c.id = m.conversation_id

         WHERE m.conversation_id = $1
         AND (
             c.user_one_id = $2
             OR c.user_two_id = $2
         )

         ORDER BY m.created_at DESC, m.id DESC

         LIMIT $3 OFFSET $4`,

        [
            conversationId,
            userId,
            limit,
            offset
        ]
    );

    return result.rows;
};