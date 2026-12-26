import { pool } from "../config/database.js";
import { randomUUID } from "node:crypto";

// Shared contact response fields
const CONTACT_SELECT = `
    SELECT
        c.id AS "contactId",
        c.contact_name AS name,
        c.contact_phone AS phone,
        u.id AS "userId",

        (u.id IS NOT NULL) AS "isRegistered",

        (
            u.id IS NOT NULL

            AND NOT EXISTS (
                SELECT 1
                FROM public.blocked_users b

                WHERE (
                    b.blocker_id = c.owner_id
                    AND b.blocked_user_id = u.id
                )

                OR (
                    b.blocker_id = u.id
                    AND b.blocked_user_id = c.owner_id
                )
            )
        ) AS "canChat",

        c.created_at AS "createdAt",
        c.updated_at AS "updatedAt"

    FROM public.contacts c

    LEFT JOIN public.users u
        ON u.id = c.contact_user_id
        AND u.phone = c.contact_phone
        AND u.is_active = TRUE
`;

// Add or update an existing contact
export const upsertContact = async (
    ownerId,
    name,
    phone,
    db = pool
) => {

    const result = await db.query(

        `INSERT INTO public.contacts (
            id,
            owner_id,
            contact_user_id,
            contact_name,
            contact_phone
        )

        SELECT
            $4,
            owner.id,
            matched.id,
            $2,
            $3

        FROM public.users owner

        LEFT JOIN public.users matched
            ON matched.phone = $3
            AND matched.id <> owner.id

        WHERE owner.id = $1
        AND owner.is_active = TRUE
        AND owner.phone IS DISTINCT FROM $3

        ON CONFLICT (owner_id, contact_phone)

        DO UPDATE SET

            contact_name = EXCLUDED.contact_name,

            contact_user_id = EXCLUDED.contact_user_id,

            updated_at = NOW()

        RETURNING id`,

        [
            ownerId,
            name,
            phone,
            randomUUID()
        ]
    );

    return result.rows[0] ?? null;
};

// Get a specific owned contact
export const findContactById = async (
    ownerId,
    contactId,
    db = pool
) => {

    const result = await db.query(

        `${CONTACT_SELECT}

         WHERE c.owner_id = $1
         AND c.id = $2`,

        [ownerId, contactId]
    );

    return result.rows[0] ?? null;
};

// Get personal contact list
export const getContacts = async (
    ownerId,
    limit,
    offset
) => {

    const result = await pool.query(

        `${CONTACT_SELECT}

         WHERE c.owner_id = $1

         ORDER BY c.contact_name ASC, c.id ASC

         LIMIT $2 OFFSET $3`,

        [ownerId, limit, offset]
    );

    return result.rows;
};

// Update personal contact name
export const updateContact = async (
    ownerId,
    contactId,
    name,
    db = pool
) => {

    const result = await db.query(

        `UPDATE public.contacts

         SET contact_name = $3,
             updated_at = NOW()

         WHERE owner_id = $1
         AND id = $2

         RETURNING id`,

        [ownerId, contactId, name]
    );

    return result.rows[0] ?? null;
};

// Serialize message authorization and block changes
export const lockChatPair = async (
    firstUserId,
    secondUserId,
    client
) => {

    const first = Math.min(
        firstUserId,
        secondUserId
    );

    const second = Math.max(
        firstUserId,
        secondUserId
    );

    await client.query(

        `SELECT pg_advisory_xact_lock(
            $1::integer,
            $2::integer
        )`,

        [first, second]
    );
};

// Check whether two users are eligible to chat
export const canUsersChat = async (
    senderId,
    receiverId,
    client
) => {

    const result = await client.query(

        `SELECT c.id

         FROM public.users s

         JOIN public.users r
            ON r.id = $2

         JOIN public.contacts c
            ON (
                (
                    c.owner_id = s.id
                    AND c.contact_user_id = r.id
                    AND c.contact_phone = r.phone
                )
                OR
                (
                    c.owner_id = r.id
                    AND c.contact_user_id = s.id
                    AND c.contact_phone = s.phone
                )
            )

         WHERE s.id = $1

         AND s.id <> r.id

         AND s.is_active = TRUE
         AND r.is_active = TRUE

         AND NOT EXISTS (

             SELECT 1

             FROM public.blocked_users b

             WHERE (
                 b.blocker_id = $1
                 AND b.blocked_user_id = $2
             )

             OR (
                 b.blocker_id = $2
                 AND b.blocked_user_id = $1
             )
         )

         ORDER BY c.id

         LIMIT 1

         FOR SHARE OF c, s, r`,

        [senderId, receiverId]
    );

    return result.rowCount > 0;
};

// Block user
export const blockUser = async (
    blockerId,
    blockedUserId,
    db = pool
) => {

    await db.query(

        `INSERT INTO public.blocked_users (
            blocker_id,
            blocked_user_id
        )

         VALUES ($1, $2)

         ON CONFLICT (
            blocker_id,
            blocked_user_id
         )

         DO NOTHING`,

        [blockerId, blockedUserId]
    );
};

// Unblock user
export const unblockUser = async (
    blockerId,
    blockedUserId,
    db = pool
) => {

    await db.query(

        `DELETE FROM public.blocked_users

         WHERE blocker_id = $1
         AND blocked_user_id = $2`,

        [blockerId, blockedUserId]
    );
};

// Personal blocked-users list
export const getBlockedUsers = async (
    userId,
    limit,
    offset
) => {

    const result = await pool.query(

        `SELECT
            u.id AS "userId",
            u.name,
            b.created_at AS "blockedAt"

         FROM public.blocked_users b

         JOIN public.users u
            ON u.id = b.blocked_user_id

         WHERE b.blocker_id = $1

         ORDER BY b.created_at DESC, u.id

         LIMIT $2 OFFSET $3`,

        [userId, limit, offset]
    );

    return result.rows;
};
// ============================================
// GET RAW CONTACT LINK FOR REVOCATION CHECK
// ============================================

export const findContactLink = async (

    ownerId,

    contactId,

    db = pool

) => {

    const result = await db.query(

        `
        SELECT

            id,

            owner_id,

            contact_user_id

        FROM public.contacts

        WHERE owner_id = $1

        AND id = $2
        `,

        [

            ownerId,

            contactId

        ]
    );

    return result.rows[0] ?? null;
};
// ============================================
// DELETE CONTACT USING DATABASE TRANSACTION
// ============================================

export const deleteContact = async (

    ownerId,

    contactId,

    db = pool

) => {

    const result = await db.query(

        `
        DELETE FROM public.contacts

        WHERE owner_id = $1

        AND id = $2

        RETURNING

            id,

            contact_user_id
        `,

        [

            ownerId,

            contactId

        ]
    );

    return result.rows[0] ?? null;
};