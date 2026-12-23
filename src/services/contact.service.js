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

// Reusable database transaction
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

// Shared contact creation logic
const saveContact = async (
    ownerId,
    data,
    client
) => {

    const phone = normalizePhone(data.phone);

    if (!phone) {

        throw new AppError(
            "Mobile number required",
            400
        );
    }

    const contact = await repository.upsertContact(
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

// Add contact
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

// Get contacts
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

// Sync contacts from phone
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

// Rename contact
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

// Remove contact
export const deleteContact = async (
    ownerId,
    contactId
) => {

    const result =
        await repository.deleteContact(
            ownerId,
            contactId
        );

    if (!result) {

        throw new AppError(
            "Contact not found",
            404
        );
    }
};

// Block user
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

    await withTransaction(async client => {

        await repository.lockChatPair(
            blockerId,
            blockedUserId,
            client
        );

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

        await repository.blockUser(
            blockerId,
            blockedUserId,
            client
        );
    });
};

// Unblock user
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
    });
};

// Get blocked users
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

// Shared authorization for chat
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

    const allowed = await repository.canUsersChat(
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