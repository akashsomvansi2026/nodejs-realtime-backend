import { pool } from "../config/database.js";

import { AppError } from "../utils/AppError.js";

import * as locationRepository
from "../repositories/location.repository.js";

import * as chatRepository
from "../repositories/chat.repository.js";

import * as contactRepository
from "../repositories/contact.repository.js";

import * as authRepository
from "../repositories/auth.repository.js";

import { assertCanChat }
from "./contact.service.js";

import {

MESSAGE_TYPES,

LOCATION_STATUS,

LOCATION_CONFIG

} from "../constants/location.constants.js";

import {

shareCurrentLocationSchema,

startLiveLocationSchema,

locationUpdateSchema

} from "../validators/location.validator.js";

import {
lockAccountsForUse
} from "../repositories/user.repository.js";

import {
getLocationFreshness
} from "../utils/locationFreshness.js";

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
// VALIDATE SERVICE INPUT
// ============================================

const validate = (schema, data) => {

const result = schema.safeParse(data);

if (!result.success) {

throw new AppError(
    "Invalid location request",
    400
);

}

return result.data;

};

// ============================================
// VALIDATE AUTHENTICATED IDENTITY
// ============================================

const validateActor = (actor) => {

if (

!actor ||

!Number.isInteger(actor.userId) ||

actor.userId <= 0 ||

typeof actor.sessionId !== "string" ||

!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    .test(actor.sessionId)

) {

throw new AppError(
    "Authentication required",
    401
);

}

};

// ============================================
// LOCK AND VERIFY ACTIVE LOCATION PARTICIPANTS
// ============================================

const ensureActiveLocationParticipants = async (
ownerId,
recipientId,
client
) => {

const accounts = await lockAccountsForUse(

[ownerId, recipientId],

client

);

if (
accounts.length !== 2 ||
accounts.some(
account => !account.is_active
)
) {

throw new AppError(
    "Account unavailable",
    403
);

}

};

// ============================================
// GET DATABASE CURRENT TIME
// ============================================

const getDatabaseTime = async (client) => {

const result = await client.query(

`SELECT statement_timestamp() AS now`

);

return new Date(result.rows[0].now);

};

// ============================================
// VERIFY ACTIVE AUTH SESSION
// ============================================

const isSessionActive = async (

userId,

sessionId,

client

) => {

const result = await client.query(

`
SELECT 1

FROM public.refresh_tokens rt

JOIN public.users u

    ON u.id = rt.user_id

WHERE rt.user_id = $1

AND rt.family_id = $2

AND rt.revoked_at IS NULL

AND rt.expires_at > statement_timestamp()

AND u.is_active = TRUE

LIMIT 1
`,

[

    userId,

    sessionId

]

);

return result.rowCount > 0;

};

// ============================================
// LOCK AUTH SESSION FAMILIES
// ============================================

const lockAuthFamilies = async (

sessionIds,

client

) => {

const uniqueIds = [

...new Set(

    sessionIds.map(id =>
        id.toLowerCase()
    )

)

].sort();

for (const sessionId of uniqueIds) {

await authRepository.lockTokenFamily(

    sessionId,

    client

);

}

};

// ============================================
// ENSURE ACTOR SESSION IS ACTIVE
// ============================================

const assertActorSession = async (

actor,

client

) => {

validateActor(actor);

const active = await isSessionActive(

actor.userId,

actor.sessionId,

client

);

if (!active) {

throw new AppError(

    "Session expired or revoked",

    401

);

}

};

// ============================================
// GET OTHER CONVERSATION PARTICIPANT
// ============================================

const otherParticipant = (

conversation,

userId

) => {

return conversation.user_one_id === userId

? conversation.user_two_id

: conversation.user_one_id;

};

// ============================================
// MESSAGE RESPONSE FORMAT
// ============================================

const formatLocationMessage = (

row,

receiverId,

liveSessionId = null

) => ({

id: row.id,

conversationId: row.conversation_id,

senderId: row.sender_id,

receiverId,

clientMessageId: row.client_message_id,

message: row.message,

messageType: row.message_type,

createdAt: row.created_at,

sequence: row.sequence,

deliveredAt: row.delivered_at,

readAt: row.read_at,

status: row.read_at

? "READ"

: row.delivered_at

    ? "DELIVERED"

    : "SENT",

location: row.message_type === MESSAGE_TYPES.LOCATION

? {

    latitude: row.location_latitude,

    longitude: row.location_longitude,

    accuracy: row.location_accuracy

}

: null,

liveLocationSessionId: liveSessionId

});

// ============================================
// LOCATION SESSION RESPONSE FORMAT
// ============================================

export const formatSession = (
row,
status = row.end_reason ?? LOCATION_STATUS.ACTIVE
) => {

const effectiveStatus = row.end_reason ?? status;

// Never return coordinates from an ended session.
const position =
!row.ended_at &&
effectiveStatus === LOCATION_STATUS.ACTIVE &&
row.latitude != null &&
row.longitude != null
? {
latitude: row.latitude,
longitude: row.longitude,
accuracy: row.accuracy,
speed: row.speed,
heading: row.heading,
recordedAt: row.recorded_at
}
: null;

const session = {
id: row.id,
messageId: row.message_id,
conversationId: row.conversation_id,
ownerUserId: row.owner_user_id,
recipientUserId: row.recipient_user_id,
durationSeconds: row.duration_seconds,
startedAt: row.started_at,
expiresAt: row.expires_at,
endedAt: row.ended_at ?? null,
endReason: row.end_reason ?? null,
lastUpdatedAt: row.last_updated_at ?? null,
sequence: String(row.last_sequence ?? 0),
status: effectiveStatus,
position
};

return {
...session,
...getLocationFreshness(session)
};

};

// ============================================
// GET BOTH CONVERSATION SNAPSHOTS
// ============================================

const getSnapshots = async (

conversation,

client

) => {

const snapshots = [];

for (const userId of [

conversation.user_one_id,

conversation.user_two_id

]) {

snapshots.push({

    userId,

    conversation:

        await chatRepository.getConversationSnapshot(

            conversation.id,

            userId,

            client

        )

});

}

return snapshots;

};

// ============================================
// LOCK MESSAGE CLIENT ID
// Prevent duplicate outgoing messages
// ============================================

const lockClientMessage = async (

senderId,

clientMessageId,

client

) => {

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

};

// ============================================
// FIND EXISTING MESSAGE FOR RETRY
// ============================================

const findExistingMessage = async (

senderId,

receiverId,

clientMessageId,

messageType,

client

) => {

const existing =

await chatRepository.findMessageByClientId(

    senderId,

    clientMessageId,

    client

);

if (!existing) return null;

const conversation =

await chatRepository.findConversationById(

    existing.conversation_id,

    senderId,

    client

);

if (

!conversation ||

existing.message_type !== messageType ||

otherParticipant(

    conversation,

    senderId

) !== receiverId

) {

throw new AppError(

    "Client message ID already used",

    409

);

}

return existing;

};

// ============================================
// PREPARE AUTHORIZED CONVERSATION
// ============================================

const prepareConversation = async (

senderId,

receiverId,

client

) => {

if (senderId === receiverId) {

throw new AppError(

    "Cannot share location with yourself",

    400

);

}

await assertCanChat(

senderId,

receiverId,

client

);

const receiver = await authRepository.findUserById(

receiverId,

client

);

if (!receiver?.is_active) {

throw new AppError(

    "Receiver unavailable",

    404

);

}

return chatRepository.findOrCreateConversation(

senderId,

receiverId,

client

);

};

// ============================================
// SHARE ONE-TIME CURRENT LOCATION
// ============================================

export const shareCurrentLocation = async (

actor,

input

) => {

validateActor(actor);

const data = validate(

shareCurrentLocationSchema,

input

);

return withTransaction(async client => {

if (actor.userId === data.receiverId) {

    throw new AppError(
        "Cannot share location with yourself",
        400
    );
}

// Account locks must precede authentication and chat locks.
await ensureActiveLocationParticipants(
    actor.userId,
    data.receiverId,
    client
);

await lockAuthFamilies(
    [actor.sessionId],
    client
);

await assertActorSession(actor, client);

await lockClientMessage(

    actor.userId,

    data.clientMessageId,

    client

);

const existing = await findExistingMessage(

    actor.userId,

    data.receiverId,

    data.clientMessageId,

    MESSAGE_TYPES.LOCATION,

    client

);

if (existing) {

    if (

        existing.location_latitude !== data.latitude ||

        existing.location_longitude !== data.longitude ||

        existing.location_accuracy !== (data.accuracy ?? null)

    ) {

        throw new AppError(

            "Conflicting location message",

            409

        );
    }

    return {

        isDuplicate: true,

        message: formatLocationMessage(

            existing,

            data.receiverId

        ),

        snapshots: []

    };
}

const conversation = await prepareConversation(

    actor.userId,

    data.receiverId,

    client

);

const message = await locationRepository.createLocationMessage({

    conversationId: conversation.id,

    senderId: actor.userId,

    clientMessageId: data.clientMessageId,

    messageType: MESSAGE_TYPES.LOCATION,

    latitude: data.latitude,

    longitude: data.longitude,

    accuracy: data.accuracy ?? null

}, client);

if (!message) {

    throw new AppError(

        "Location message already exists",

        409

    );
}

await chatRepository.incrementRevision(

    conversation.id,

    client

);

return {

    isDuplicate: false,

    message: formatLocationMessage(

        message,

        data.receiverId

    ),

    snapshots: await getSnapshots(

        conversation,

        client

    )

};

});

};

// ============================================
// FIND AND LOCK AUTHORIZED LIVE SESSION
// ============================================

const loadAndLockSession = async (

actor,

sessionId,

client

) => {

validateActor(actor);

const initial =

await locationRepository.findSessionIdentity(

    sessionId,

    actor.userId,

    client

);

if (!initial) {

throw new AppError(

    "Location session not found",

    404

);

}

// Lock both participants before family, pair and live-session locks.
// Inactive-session resolution can still return terminal metadata.
await lockAccountsForUse(
[initial.owner_user_id, initial.recipient_user_id],
client
);

await lockAuthFamilies(

[

    actor.sessionId,

    initial.owner_session_id

],

client

);

await assertActorSession(actor, client);

await contactRepository.lockChatPair(

initial.owner_user_id,

initial.recipient_user_id,

client

);

const session =

await locationRepository.findSessionIdentity(

    sessionId,

    actor.userId,

    client,

    true

);

if (!session) {

throw new AppError(

    "Location session not found",

    404

);

}

return session;

};

// ============================================
// DETERMINE INACTIVE SESSION REASON
// ============================================

const getInactiveReason = async (

session,

client

) => {

const now = await getDatabaseTime(client);

if (session.ended_at) {

return session.end_reason;

}

if (new Date(session.expires_at) <= now) {

return LOCATION_STATUS.EXPIRED;

}

const owner = await authRepository.findUserById(

session.owner_user_id,

client

);

const recipient = await authRepository.findUserById(

session.recipient_user_id,

client

);

if (!owner?.is_active || !recipient?.is_active) {

return LOCATION_STATUS.ACCOUNT_UNAVAILABLE;

}

const active = await isSessionActive(

session.owner_user_id,

session.owner_session_id,

client

);

if (!active) {

return LOCATION_STATUS.SESSION_REVOKED;

}

const blocked = await client.query(

`
SELECT 1

FROM public.blocked_users

WHERE (

    blocker_id = $1

    AND blocked_user_id = $2

)

OR (

    blocker_id = $2

    AND blocked_user_id = $1

)

LIMIT 1
`,

[

    session.owner_user_id,

    session.recipient_user_id

]

);

if (blocked.rowCount > 0) {

return LOCATION_STATUS.BLOCKED;

}

const canChat =

await contactRepository.canUsersChat(

    session.owner_user_id,

    session.recipient_user_id,

    client

);

if (!canChat) {

return LOCATION_STATUS.CONTACT_REVOKED;

}

return null;

};

// ============================================
// RESOLVE AND CLEAN INACTIVE SESSION
// ============================================

const resolveInactiveSession = async (

identity,

client

) => {

if (identity.ended_at) {

return {

    stateChanged: false,

    session: formatSession(

        identity,

        identity.end_reason

    )

};

}

const reason = await getInactiveReason(

identity,

client

);

if (!reason) {

throw new AppError(

    "Location session unavailable",

    404

);

}

const ended = await locationRepository.endLiveSession(

identity.id,

reason,

client

);

const current = {

...identity,

...ended

};

return {

stateChanged: Boolean(ended),

session: formatSession(

    current,

    current.end_reason ?? reason

)

};

};

// ============================================
// START LIVE LOCATION SHARING
// ============================================

export const startLiveLocation = async (

actor,

input

) => {

validateActor(actor);

const data = validate(

startLiveLocationSchema,

input

);

return withTransaction(async client => {

if (actor.userId === data.receiverId) {

    throw new AppError(
        "Cannot share location with yourself",
        400
    );
}

// Account locks must precede authentication and chat locks.
await ensureActiveLocationParticipants(
    actor.userId,
    data.receiverId,
    client
);

await lockAuthFamilies(
    [actor.sessionId],
    client
);

await assertActorSession(actor, client);

await lockClientMessage(

    actor.userId,

    data.clientMessageId,

    client

);

const existing = await findExistingMessage(

    actor.userId,

    data.receiverId,

    data.clientMessageId,

    MESSAGE_TYPES.LIVE_LOCATION,

    client

);

// Return the existing session on retry

if (existing) {

    const previous =

        await locationRepository.findSessionByMessageId(

            existing.id,

            actor.userId,

            client

        );

    if (

        !previous ||

        previous.duration_seconds !== data.durationSeconds ||

        previous.owner_session_id.toLowerCase() !==

            actor.sessionId.toLowerCase()

    ) {

        throw new AppError(

            "Conflicting live location request",

            409

        );
    }

    await contactRepository.lockChatPair(

        actor.userId,

        data.receiverId,

        client

    );

    const identity =

        await locationRepository.findSessionIdentity(

            previous.id,

            actor.userId,

            client,

            true

        );

    if (!identity) {

        throw new AppError(

            "Location session not found",

            404

        );
    }

    const active =

        await locationRepository.getActiveSession(

            identity.id,

            actor.userId,

            client

        );

    const resolved = active

        ? {

            stateChanged: false,

            session: formatSession(active)

        }

        : await resolveInactiveSession(

            identity,

            client

        );

    return {

        isDuplicate: true,

        ...resolved,

        message: formatLocationMessage(

            existing,

            data.receiverId,

            identity.id

        ),

        snapshots: []

    };

}


// Create or reuse conversation

const conversation = await prepareConversation(

    actor.userId,

    data.receiverId,

    client

);


// Create LIVE_LOCATION message

const message =

    await locationRepository.createLocationMessage({

        conversationId: conversation.id,

        senderId: actor.userId,

        clientMessageId: data.clientMessageId,

        messageType: MESSAGE_TYPES.LIVE_LOCATION

    }, client);

if (!message) {

    throw new AppError(

        "Location message already exists",

        409

    );
}


// Create sharing session

const createdSession =

    await locationRepository.createLiveSession({

        messageId: message.id,

        ownerSessionId: actor.sessionId,

        durationSeconds: data.durationSeconds

    }, client);

if (!createdSession) {

    throw new AppError(

        "Unable to create location session",

        409

    );
}


// Get authorized session information

const session =

    await locationRepository.getActiveSession(

        createdSession.id,

        actor.userId,

        client

    );

if (!session) {

    throw new AppError(

        "Unable to start location sharing",

        409

    );
}


// Update conversation revision

await chatRepository.incrementRevision(

    conversation.id,

    client

);

return {

    isDuplicate: false,

    stateChanged: true,

    session: formatSession(session),

    message: formatLocationMessage(

        message,

        data.receiverId,

        session.id

    ),

    snapshots: await getSnapshots(

        conversation,

        client

    )

};

});

};

// ============================================
// CHECK DUPLICATE GPS UPDATE
// ============================================

const matchesLocationUpdate = (

current,

data

) => {

return (

current.latitude === data.latitude &&

current.longitude === data.longitude &&

current.accuracy === (data.accuracy ?? null) &&

current.speed === (data.speed ?? null) &&

current.heading === (data.heading ?? null) &&

new Date(current.recorded_at).getTime() ===

    new Date(data.recordedAt).getTime()

);

};

// ============================================
// UPDATE LIVE LOCATION
// ============================================

export const updateLiveLocation = async (

actor,

input

) => {

const data = validate(

locationUpdateSchema,

input

);

return withTransaction(async client => {

const identity = await loadAndLockSession(

    actor,

    data.sessionId,

    client

);


// Only the original sharing session
// may submit new GPS coordinates

if (

    identity.owner_user_id !== actor.userId ||

    identity.owner_session_id.toLowerCase() !==

        actor.sessionId.toLowerCase()

) {

    throw new AppError(

        "Location update not authorized",

        403

    );
}


const updated =

    await locationRepository.updateLiveLocation({

        ...data,

        ownerUserId: actor.userId,

        ownerSessionId: actor.sessionId

    }, client);


// New position successfully stored

if (updated) {

    return {

        accepted: true,

        isDuplicate: false,

        stateChanged: false,

        session: formatSession(updated)

    };
}


// Determine why update was not accepted

const current =

    await locationRepository.getActiveSession(

        data.sessionId,

        actor.userId,

        client

    );


// Session stopped, expired or revoked

if (!current) {

    const resolved = await resolveInactiveSession(

        identity,

        client

    );

    return {

        accepted: false,

        isDuplicate: false,

        code: "SESSION_INACTIVE",

        ...resolved

    };
}


const incomingSequence = BigInt(data.sequence);

const storedSequence = BigInt(

    current.last_sequence

);


// Duplicate retry

if (incomingSequence === storedSequence) {

    const matches = matchesLocationUpdate(

        current,

        data

    );

    return {

        accepted: matches,

        isDuplicate: matches,

        stateChanged: false,

        code: matches

            ? undefined

            : "SEQUENCE_CONFLICT",

        session: formatSession(current)

    };
}


// Reject an older position

if (incomingSequence < storedSequence) {

    return {

        accepted: false,

        isDuplicate: false,

        stateChanged: false,

        code: "STALE_SEQUENCE",

        session: formatSession(current)

    };
}


// Check GPS update timing

const now = await getDatabaseTime(client);

const recordedAt = new Date(data.recordedAt);

let code = "LOCATION_UPDATE_REJECTED";

if (

    now.getTime() - recordedAt.getTime() >

        LOCATION_CONFIG.MAX_RECORDED_AGE_MS ||

    recordedAt.getTime() - now.getTime() >

        LOCATION_CONFIG.MAX_FUTURE_CLOCK_SKEW_MS ||

    (

        current.recorded_at &&

        recordedAt < new Date(current.recorded_at)

    )

) {

    code = "STALE_TIMESTAMP";

} else if (

    current.last_updated_at &&

    now.getTime() -

        new Date(current.last_updated_at).getTime() <

        LOCATION_CONFIG.MIN_UPDATE_INTERVAL_MS

) {

    code = "RATE_LIMITED";
}

return {

    accepted: false,

    isDuplicate: false,

    stateChanged: false,

    code,

    session: formatSession(current)

};

});

};

// ============================================
// GET LIVE LOCATION SESSION
// ============================================

export const getLiveLocation = async (

actor,

sessionId

) => {

return withTransaction(async client => {

const identity = await loadAndLockSession(

    actor,

    sessionId,

    client

);

const active =

    await locationRepository.getActiveSession(

        sessionId,

        actor.userId,

        client

    );

if (active) {

    return {

        stateChanged: false,

        session: formatSession(active)

    };
}

return resolveInactiveSession(

    identity,

    client

);

});

};

// ============================================
// GET ALL ACTIVE SESSIONS
// ============================================

export const getActiveLocations = async (

actor,

page = 1,

limit = 20

) => {

validateActor(actor);

if (

!Number.isInteger(page) ||

page < 1 ||

page > 10000 ||

!Number.isInteger(limit) ||

limit < 1 ||

limit > 100

) {

throw new AppError(

    "Invalid pagination",

    400

);

}

return withTransaction(async client => {

await lockAccountsForUse(
    [actor.userId],
    client
);

await lockAuthFamilies(

    [actor.sessionId],

    client

);

await assertActorSession(actor, client);

const offset = (page - 1) * limit;

const sessions =

    await locationRepository.getUserActiveSessions(

        actor.userId,

        limit,

        offset,

        client

    );

return sessions.map(session =>

    formatSession(session)

);

});

};

// ============================================
// STOP LIVE LOCATION SHARING
// ============================================

export const stopLiveLocation = async (

actor,

sessionId

) => {

return withTransaction(async client => {

const identity = await loadAndLockSession(

    actor,

    sessionId,

    client

);


// Only the sharing user can stop.
// They may stop from another valid device.

if (identity.owner_user_id !== actor.userId) {

    throw new AppError(

        "You cannot stop this sharing session",

        403

    );
}

if (identity.ended_at) {

    return {

        isDuplicate: true,

        stateChanged: false,

        session: formatSession(

            identity,

            identity.end_reason

        )

    };
}

const ended =

    await locationRepository.endLiveSession(

        sessionId,

        LOCATION_STATUS.STOPPED,

        client

    );

const current = {

    ...identity,

    ...ended

};

return {

    isDuplicate: !ended,

    stateChanged: Boolean(ended),

    session: formatSession(

        current,

        current.end_reason ?? LOCATION_STATUS.STOPPED

    )

};

});

};

// ============================================
// AUTOMATIC LIVE LOCATION CLEANUP
// ============================================

export const expireLiveLocations = async (
batchSize = 200
) => {

return withTransaction(async client => {

    const expired =
        await locationRepository.expireLiveSessions(

            client,

            batchSize
        );


    if (!expired.length) {

        return [];
    }


    const sessionIds = expired.map(

        session => session.id
    );


    const result = await client.query(

        `
        SELECT

            l.*,

            c.id AS conversation_id,

            m.sender_id AS owner_user_id,

            CASE

                WHEN c.user_one_id = m.sender_id
                THEN c.user_two_id

                ELSE c.user_one_id

            END AS recipient_user_id

        FROM public.live_location_sessions l

        JOIN public.messages m
            ON m.id = l.message_id

        JOIN public.conversations c
            ON c.id = m.conversation_id

        WHERE l.id = ANY($1::uuid[])
        `,

        [sessionIds]
    );


    return result.rows.map(row =>

        formatSession(

            row,

            row.end_reason
        )
    );
});

};
// ============================================
// AUTHORIZE OUTGOING LIVE LOCATION DELIVERY
// INTERNAL SERVER USE ONLY
// ============================================

export const withAuthorizedLocationDelivery = async (

actor,

sessionId,

terminal,

publish

) => {

validateActor(actor);


if (typeof publish !== "function") {

    throw new AppError(

        "Invalid location publisher",

        500
    );
}


return withTransaction(async client => {


    // Lock and validate participant identity
    const identity =
        await loadAndLockSession(

            actor,

            sessionId,

            client
        );


    // Ended location notification
    if (terminal) {

        if (

            !identity.ended_at ||

            !identity.end_reason

        ) {

            return false;
        }


        const session = formatSession(

            identity,

            identity.end_reason
        );


        // Explicitly remove sensitive coordinates
        const payload = {

            ...session,

            position: null
        };


        return publish(payload) === true;
    }


    // Do not deliver previously ended sessions
    if (identity.ended_at) {

        return false;
    }


    // Revalidate current database authorization
    const current =
        await locationRepository.getActiveSession(

            sessionId,

            actor.userId,

            client
        );


    if (!current) {

        return false;
    }


    const session = formatSession(current);


    const expiresAt = new Date(

        session.expiresAt

    ).getTime();


    // Final active-session check
    if (

        session.status !== LOCATION_STATUS.ACTIVE ||

        !Number.isFinite(expiresAt) ||

        expiresAt <= Date.now()

    ) {

        return false;
    }


    // Publish synchronously while authorization
    // locks are still held.
    return publish(session) === true;
});

};