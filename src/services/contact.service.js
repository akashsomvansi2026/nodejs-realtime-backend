import { pool } from "../config/database.js";

import { AppError } from "../utils/AppError.js";

import {

    normalizePhone

} from "../utils/phone.js";

import {

    findUserById

} from "../repositories/auth.repository.js";

import * as repository
    from "../repositories/contact.repository.js";

import * as locationRepository
    from "../repositories/location.repository.js";

import {

    LOCATION_STATUS

} from "../constants/location.constants.js";


// ============================================
// REUSABLE DATABASE TRANSACTION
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
// PREPARE TERMINATED LOCATION EVENT PAYLOADS
// ============================================

const getEndedSessionPayloads = async (

    endedSessions,

    participantId,

    client

) => {

    const result = [];

    for (const ended of endedSessions) {

        const session =

            await locationRepository.findSessionIdentity(

                ended.id,

                participantId,

                client

            );


        if (!session) continue;


        result.push({

            id: session.id,

            messageId: session.message_id,

            conversationId: session.conversation_id,

            ownerUserId: session.owner_user_id,

            recipientUserId: session.recipient_user_id,

            durationSeconds: session.duration_seconds,

            startedAt: session.started_at,

            expiresAt: session.expires_at,

            endedAt: session.ended_at,

            endReason: session.end_reason,

            lastUpdatedAt: session.last_updated_at,

            sequence: String(

                session.last_sequence ?? 0

            ),

            status: session.end_reason,

            position: null

        });
    }

    return result;
};


// ============================================
// REVOKE LOCATION SHARING BETWEEN TWO USERS
// ============================================

const revokeLocationSharing = async (

    firstUserId,

    secondUserId,

    reason,

    client

) => {

    const endedSessions =

        await locationRepository.endLiveSessionsForPair(

            firstUserId,

            secondUserId,

            reason,

            client

        );


    return getEndedSessionPayloads(

        endedSessions,

        firstUserId,

        client

    );
};


// ============================================
// SHARED CONTACT CREATION LOGIC
// ============================================

const saveContact = async (

    ownerId,

    data,

    client

) => {

    const phone = normalizePhone(

        data.phone

    );


    if (!phone) {

        throw new AppError(

            "Mobile number required",

            400

        );
    }


    const contact =

        await repository.upsertContact(

            ownerId,

            data.name,

            phone,

            client

        );


    if (!contact) {

        throw new AppError(

            "Cannot add this contact",

            400

        );
    }


    return repository.findContactById(

        ownerId,

        contact.id,

        client

    );
};


// ============================================
// ADD CONTACT
// ============================================

export const addContact = async (

    ownerId,

    data

) => {

    return withTransaction(client =>

        saveContact(

            ownerId,

            data,

            client

        )

    );
};


// ============================================
// GET CONTACTS
// ============================================

export const getContacts = async (

    ownerId,

    page,

    limit

) => {

    return repository.getContacts(

        ownerId,

        limit,

        (page - 1) * limit

    );
};


// ============================================
// SYNC PHONE CONTACTS
// ============================================

export const syncContacts = async (

    ownerId,

    contacts

) => {

    const uniqueContacts = new Map();


    for (const contact of contacts) {

        const phone = normalizePhone(

            contact.phone

        );


        if (!phone) {

            throw new AppError(

                "Invalid contact mobile number",

                400

            );
        }


        uniqueContacts.set(phone, {

            name: contact.name,

            phone

        });
    }


    return withTransaction(async client => {

        const result = [];


        const orderedContacts =

            [...uniqueContacts.values()]

                .sort((a, b) =>

                    a.phone.localeCompare(b.phone)

                );


        for (const contact of orderedContacts) {

            const saved = await saveContact(

                ownerId,

                contact,

                client

            );

            result.push(saved);
        }


        return result;

    });
};


// ============================================
// UPDATE CONTACT NAME
// ============================================

export const updateContact = async (

    ownerId,

    contactId,

    data

) => {

    return withTransaction(async client => {


        const result =

            await repository.updateContact(

                ownerId,

                contactId,

                data.name,

                client

            );


        if (!result) {

            throw new AppError(

                "Contact not found",

                404

            );
        }


        return repository.findContactById(

            ownerId,

            contactId,

            client

        );

    });
};


// ============================================
// DELETE CONTACT AND REVOKE LOCATION IF NEEDED
// ============================================

export const deleteContact = async (

    ownerId,

    contactId

) => {

    return withTransaction(async client => {


        // 1. Find existing contact relationship

        const contact =

            await repository.findContactLink(

                ownerId,

                contactId,

                client

            );


        if (!contact) {

            throw new AppError(

                "Contact not found",

                404

            );
        }


        const contactUserId =

            contact.contact_user_id;


        // 2. Serialize authorization changes
        //    for registered contact users

        if (contactUserId !== null) {

            await repository.lockChatPair(

                ownerId,

                contactUserId,

                client

            );
        }


        // 3. Delete contact inside transaction

        const deleted =

            await repository.deleteContact(

                ownerId,

                contactId,

                client

            );


        if (!deleted) {

            throw new AppError(

                "Contact not found",

                404

            );
        }


        // 4. Detect concurrent relationship changes

        if (

            deleted.contact_user_id !== contactUserId

        ) {

            throw new AppError(

                "Contact changed. Please retry.",

                409

            );
        }


        // 5. Unregistered contact has no chat session

        if (contactUserId === null) {

            return {

                endedSessions: []

            };
        }


        // 6. Check whether reverse contact
        //    still allows chat

        const canChat =

            await repository.canUsersChat(

                ownerId,

                contactUserId,

                client

            );


        // 7. Keep sharing if relationship
        //    remains authorized

        if (canChat) {

            return {

                endedSessions: []

            };
        }


        // 8. Permanently end unauthorized sharing

        const endedSessions =

            await revokeLocationSharing(

                ownerId,

                contactUserId,

                LOCATION_STATUS.CONTACT_REVOKED,

                client

            );


        return {

            endedSessions

        };

    });
};


// ============================================
// BLOCK USER AND TERMINATE LIVE LOCATION
// ============================================

export const blockUser = async (

    blockerId,

    blockedUserId

) => {

    if (blockerId === blockedUserId) {

        throw new AppError(

            "You cannot block yourself",

            400

        );
    }


    return withTransaction(async client => {


        // 1. Lock the conversation pair

        await repository.lockChatPair(

            blockerId,

            blockedUserId,

            client

        );


        // 2. Verify target user exists

        const target = await findUserById(

            blockedUserId,

            client

        );


        if (!target) {

            throw new AppError(

                "User not found",

                404

            );
        }


        // 3. Save block relationship

        await repository.blockUser(

            blockerId,

            blockedUserId,

            client

        );


        // 4. Terminate sharing in both directions

        const endedSessions =

            await revokeLocationSharing(

                blockerId,

                blockedUserId,

                LOCATION_STATUS.BLOCKED,

                client

            );


        return {

            endedSessions

        };

    });
};


// ============================================
// UNBLOCK USER
// ============================================

export const unblockUser = async (

    blockerId,

    blockedUserId

) => {

    if (blockerId === blockedUserId) {

        throw new AppError(

            "Invalid user ID",

            400

        );
    }


    await withTransaction(async client => {


        await repository.lockChatPair(

            blockerId,

            blockedUserId,

            client

        );


        await repository.unblockUser(

            blockerId,

            blockedUserId,

            client

        );


        // IMPORTANT:
        // Previously terminated location sessions
        // must never restart automatically.

    });
};


// ============================================
// GET BLOCKED USERS
// ============================================

export const getBlockedUsers = async (

    userId,

    page,

    limit

) => {

    return repository.getBlockedUsers(

        userId,

        limit,

        (page - 1) * limit

    );
};


// ============================================
// SHARED CHAT AUTHORIZATION
// ============================================

export const assertCanChat = async (

    senderId,

    receiverId,

    client

) => {

    await repository.lockChatPair(

        senderId,

        receiverId,

        client

    );


    const allowed =

        await repository.canUsersChat(

            senderId,

            receiverId,

            client

        );


    if (!allowed) {

        const error = new AppError(

            "Chat is not allowed for this contact",

            403

        );


        error.code = "CONTACT_REQUIRED";


        throw error;
    }
};