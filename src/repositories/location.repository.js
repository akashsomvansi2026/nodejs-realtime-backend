import { pool } from "../config/database.js";

import { randomUUID } from "node:crypto";

import {

    MESSAGE_TYPES,

    LOCATION_CONFIG,

    LOCATION_STATUS,

    LOCATION_MESSAGE_PREVIEWS,

    LOCATION_END_REASONS

} from "../constants/location.constants.js";


// =========================================
// COMMON TABLE JOINS
// =========================================

const MESSAGE_JOINS = `

    FROM public.messages m

    JOIN public.conversations c
        ON c.id = m.conversation_id

    JOIN public.users s
        ON s.id = m.sender_id

    JOIN public.users r
        ON r.id = CASE

            WHEN c.user_one_id = m.sender_id

            THEN c.user_two_id

            ELSE c.user_one_id

        END
`;


// =========================================
// SESSION IDENTITY FIELDS
// Internal use only
// =========================================

const SESSION_IDENTITY_FIELDS = `

    l.id,

    l.message_id,

    c.id AS conversation_id,

    m.sender_id AS owner_user_id,

    r.id AS recipient_user_id,

    l.owner_session_id,

    l.duration_seconds,

    l.last_sequence,

    l.last_updated_at,

    l.started_at,

    l.expires_at,

    l.ended_at,

    l.end_reason

`;


// =========================================
// PUBLIC ACTIVE SESSION FIELDS
// Never include auth session credentials
// =========================================

const ACTIVE_SESSION_FIELDS = `

    l.id,

    l.message_id,

    c.id AS conversation_id,

    m.sender_id AS owner_user_id,

    r.id AS recipient_user_id,

    l.duration_seconds,

    l.latitude,

    l.longitude,

    l.accuracy,

    l.speed,

    l.heading,

    l.last_sequence,

    l.recorded_at,

    l.last_updated_at,

    l.started_at,

    l.expires_at

`;


// =========================================
// COMMON ACTIVE SESSION CONDITIONS
// =========================================

const ACTIVE_SESSION_CONDITIONS = `

    m.message_type = 'LIVE_LOCATION'

    AND m.sender_id IN (
        c.user_one_id,
        c.user_two_id
    )

    AND l.ended_at IS NULL

    AND l.expires_at > statement_timestamp()

    AND s.is_active = TRUE

    AND r.is_active = TRUE

    AND EXISTS (

        SELECT 1

        FROM public.refresh_tokens rt

        WHERE rt.user_id = m.sender_id

        AND rt.family_id = l.owner_session_id

        AND rt.revoked_at IS NULL

        AND rt.expires_at > statement_timestamp()

    )

    AND EXISTS (

        SELECT 1

        FROM public.contacts ct

        WHERE (

            ct.owner_id = s.id

            AND ct.contact_user_id = r.id

            AND ct.contact_phone = r.phone

        )

        OR (

            ct.owner_id = r.id

            AND ct.contact_user_id = s.id

            AND ct.contact_phone = s.phone

        )

    )

    AND NOT EXISTS (

        SELECT 1

        FROM public.blocked_users b

        WHERE (

            b.blocker_id = s.id

            AND b.blocked_user_id = r.id

        )

        OR (

            b.blocker_id = r.id

            AND b.blocked_user_id = s.id

        )

    )

`;


// =========================================
// CREATE LOCATION CHAT MESSAGE
// =========================================

export const createLocationMessage = async (

    {
        conversationId,

        senderId,

        clientMessageId,

        messageType,

        latitude = null,

        longitude = null,

        accuracy = null
    },

    db = pool

) => {

    if (

        messageType !== MESSAGE_TYPES.LOCATION &&

        messageType !== MESSAGE_TYPES.LIVE_LOCATION

    ) {

        throw new Error(
            "Invalid location message type"
        );
    }

    const preview =

        LOCATION_MESSAGE_PREVIEWS[messageType];

    const result = await db.query(

        `
        INSERT INTO public.messages (

            id,

            conversation_id,

            sender_id,

            client_message_id,

            message,

            message_type,

            location_latitude,

            location_longitude,

            location_accuracy

        )

        VALUES (

            $1, $2, $3, $4, $5,

            $6, $7, $8, $9

        )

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

            preview,

            messageType,

            latitude,

            longitude,

            accuracy

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// CREATE LIVE LOCATION SESSION
// =========================================

export const createLiveSession = async (

    {

        messageId,

        ownerSessionId,

        durationSeconds

    },

    db = pool

) => {

    const result = await db.query(

        `
        INSERT INTO public.live_location_sessions (

            id,

            message_id,

            owner_session_id,

            duration_seconds,

            started_at,

            expires_at

        )

        SELECT

            $1,

            m.id,

            $3,

            $4::integer,

            statement_timestamp(),

            statement_timestamp()
                + (
                    $4::integer
                    * INTERVAL '1 second'
                )

        FROM public.messages m

        WHERE m.id = $2

        AND m.message_type = 'LIVE_LOCATION'

        ON CONFLICT (message_id)

        DO NOTHING

        RETURNING

            id,

            message_id,

            duration_seconds,

            started_at,

            expires_at
        `,

        [

            randomUUID(),

            messageId,

            ownerSessionId,

            durationSeconds

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// FIND SESSION IDENTITY
// Without returning GPS coordinates
// =========================================

export const findSessionIdentity = async (

    sessionId,

    userId,

    db = pool,

    lock = false

) => {

    const result = await db.query(

        `
        SELECT ${SESSION_IDENTITY_FIELDS}

        ${MESSAGE_JOINS}

        JOIN public.live_location_sessions l

            ON l.message_id = m.id

        WHERE l.id = $1

        AND m.message_type = 'LIVE_LOCATION'

        AND $2 IN (
            c.user_one_id,
            c.user_two_id
        )

        ${lock ? "FOR UPDATE OF l" : ""}
        `,

        [

            sessionId,

            userId

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// FIND SESSION BY MESSAGE ID
// Used for duplicate request handling
// =========================================

export const findSessionByMessageId = async (

    messageId,

    userId,

    db = pool

) => {

    const result = await db.query(

        `
        SELECT ${SESSION_IDENTITY_FIELDS}

        ${MESSAGE_JOINS}

        JOIN public.live_location_sessions l

            ON l.message_id = m.id

        WHERE m.id = $1

        AND m.message_type = 'LIVE_LOCATION'

        AND $2 IN (
            c.user_one_id,
            c.user_two_id
        )
        `,

        [

            messageId,

            userId

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// GET AUTHORIZED ACTIVE SESSION
// =========================================

export const getActiveSession = async (

    sessionId,

    userId,

    db = pool

) => {

    const result = await db.query(

        `
        SELECT ${ACTIVE_SESSION_FIELDS}

        ${MESSAGE_JOINS}

        JOIN public.live_location_sessions l

            ON l.message_id = m.id

        WHERE l.id = $1

        AND $2 IN (

            c.user_one_id,

            c.user_two_id

        )

        AND ${ACTIVE_SESSION_CONDITIONS}
        `,

        [

            sessionId,

            userId

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// GET USER'S ACTIVE SHARING SESSIONS
// =========================================

export const getUserActiveSessions = async (

    userId,

    limit = 20,

    offset = 0,

    db = pool

) => {

    const result = await db.query(

        `
        SELECT ${ACTIVE_SESSION_FIELDS}

        ${MESSAGE_JOINS}

        JOIN public.live_location_sessions l

            ON l.message_id = m.id

        WHERE $1 IN (

            c.user_one_id,

            c.user_two_id

        )

        AND ${ACTIVE_SESSION_CONDITIONS}

        ORDER BY

            l.started_at DESC,

            l.id DESC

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


// =========================================
// UPDATE LIVE LOCATION
// =========================================

export const updateLiveLocation = async (

    {

        sessionId,

        ownerUserId,

        ownerSessionId,

        latitude,

        longitude,

        accuracy = null,

        speed = null,

        heading = null,

        sequence,

        recordedAt

    },

    db = pool

) => {

    const result = await db.query(

        `
        UPDATE public.live_location_sessions l

        SET

            latitude = $4,

            longitude = $5,

            accuracy = $6,

            speed = $7,

            heading = $8,

            last_sequence = $9::bigint,

            recorded_at = $10::timestamptz,

            last_updated_at = statement_timestamp()

        ${MESSAGE_JOINS}

        WHERE l.id = $1

        AND l.message_id = m.id

        AND m.sender_id = $2

        AND l.owner_session_id = $3

        AND ${ACTIVE_SESSION_CONDITIONS}

        AND $9::bigint > l.last_sequence

        AND (

            l.recorded_at IS NULL

            OR $10::timestamptz >= l.recorded_at

        )

        AND (

            l.last_updated_at IS NULL

            OR l.last_updated_at <=

                statement_timestamp()

                - (
                    $11::bigint
                    * INTERVAL '1 millisecond'
                )

        )

        AND $10::timestamptz >=

            statement_timestamp()

            - (
                $12::bigint
                * INTERVAL '1 millisecond'
            )

        AND $10::timestamptz <=

            statement_timestamp()

            + (
                $13::bigint
                * INTERVAL '1 millisecond'
            )

        RETURNING ${ACTIVE_SESSION_FIELDS}
        `,

        [

            sessionId,

            ownerUserId,

            ownerSessionId,

            latitude,

            longitude,

            accuracy,

            speed,

            heading,

            sequence,

            recordedAt,

            LOCATION_CONFIG.MIN_UPDATE_INTERVAL_MS,

            LOCATION_CONFIG.MAX_RECORDED_AGE_MS,

            LOCATION_CONFIG.MAX_FUTURE_CLOCK_SKEW_MS

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// COMMON SESSION TERMINATION FIELDS
// =========================================

const END_SESSION_FIELDS = `

    ended_at = statement_timestamp(),

    latitude = NULL,

    longitude = NULL,

    accuracy = NULL,

    speed = NULL,

    heading = NULL,

    recorded_at = NULL

`;


// =========================================
// STOP / REVOKE SINGLE SESSION
// Internal function: service must authorize
// =========================================

export const endLiveSession = async (

    sessionId,

    reason = LOCATION_STATUS.STOPPED,

    db = pool

) => {

    if (!LOCATION_END_REASONS.includes(reason)) {

        throw new Error(
            "Invalid location session end reason"
        );
    }

    const result = await db.query(

        `
        UPDATE public.live_location_sessions l

        SET

            ${END_SESSION_FIELDS},

            end_reason = CASE

                WHEN l.expires_at <= statement_timestamp()

                THEN 'EXPIRED'

                ELSE $2

            END

        WHERE l.id = $1

        AND l.ended_at IS NULL

        RETURNING

            l.id,

            l.message_id,

            l.ended_at,

            l.end_reason
        `,

        [

            sessionId,

            reason

        ]
    );

    return result.rows[0] ?? null;
};


// =========================================
// EXPIRE OUTDATED LIVE SESSIONS
// =========================================

export const expireLiveSessions = async (

    db = pool

) => {

    const result = await db.query(

        `
        UPDATE public.live_location_sessions l

        SET

            ${END_SESSION_FIELDS},

            end_reason = 'EXPIRED'

        WHERE l.ended_at IS NULL

        AND l.expires_at <= statement_timestamp()

        RETURNING

            l.id,

            l.message_id,

            l.ended_at,

            l.end_reason
        `
    );

    return result.rows;
};


// =========================================
// END ALL SESSIONS BETWEEN TWO USERS
// Used by block / contact revocation
// =========================================

export const endLiveSessionsForPair = async (

    firstUserId,

    secondUserId,

    reason,

    db = pool

) => {

    if (!LOCATION_END_REASONS.includes(reason)) {

        throw new Error(
            "Invalid location session end reason"
        );
    }

    const result = await db.query(

        `
        UPDATE public.live_location_sessions l

        SET

            ${END_SESSION_FIELDS},

            end_reason = CASE

                WHEN l.expires_at <= statement_timestamp()

                THEN 'EXPIRED'

                ELSE $3

            END

        FROM public.messages m

        JOIN public.conversations c

            ON c.id = m.conversation_id

        WHERE l.message_id = m.id

        AND c.user_one_id = $1

        AND c.user_two_id = $2

        AND l.ended_at IS NULL

        RETURNING

            l.id,

            l.message_id,

            l.ended_at,

            l.end_reason
        `,

        [

            Math.min(firstUserId, secondUserId),

            Math.max(firstUserId, secondUserId),

            reason

        ]
    );

    return result.rows;
};


// =========================================
// END SESSIONS ON AUTH SESSION REVOCATION
// =========================================

export const endLiveSessionsForAuthSession = async (

    ownerUserId,

    ownerSessionId,

    db = pool

) => {

    const result = await db.query(

        `
        UPDATE public.live_location_sessions l

        SET

            ${END_SESSION_FIELDS},

            end_reason = 'SESSION_REVOKED'

        FROM public.messages m

        WHERE l.message_id = m.id

        AND m.sender_id = $1

        AND l.owner_session_id = $2

        AND l.ended_at IS NULL

        RETURNING

            l.id,

            l.message_id,

            l.ended_at,

            l.end_reason
        `,

        [

            ownerUserId,

            ownerSessionId

        ]
    );

    return result.rows;
};
// Stop all live location sessions involving a user
export const endLiveSessionsForUser = async (
    userId,
    client
) => {

    const result = await client.query(

        `UPDATE public.live_location_sessions AS session

         SET
            ended_at = statement_timestamp(),

            end_reason = CASE
                WHEN session.expires_at <= statement_timestamp()
                THEN 'EXPIRED'
                ELSE 'ACCOUNT_UNAVAILABLE'
            END,

            latitude = NULL,
            longitude = NULL,
            accuracy = NULL,
            speed = NULL,
            heading = NULL,
            recorded_at = NULL

         FROM public.messages AS message

         INNER JOIN public.conversations AS conversation
            ON conversation.id = message.conversation_id

         WHERE session.message_id = message.id

         AND (
            conversation.user_one_id = $1
            OR conversation.user_two_id = $1
         )

         AND session.ended_at IS NULL

         RETURNING
            session.id,
            session.message_id,
            session.ended_at,
            session.end_reason`,

        [userId]
    );

    return result.rows;
};