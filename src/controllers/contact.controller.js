import * as service
    from "../services/contact.service.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";
import {

    getIO

} from "../sockets/index.js";

import {

    emitEndedLocations

} from "../sockets/emitters/location.emitter.js";

// Add contact
export const addContact = asyncHandler(
    async (req, res) => {

        const data = await service.addContact(
            req.user.id,
            req.validated.body
        );

        res.status(200).json({
            success: true,
            message: "Contact saved successfully",
            data
        });
    }
);

// Get contacts
export const getContacts = asyncHandler(
    async (req, res) => {

        const { page, limit } =
            req.validated.query;

        const data = await service.getContacts(
            req.user.id,
            page,
            limit
        );

        res.status(200).json({
            success: true,
            message: "Contacts fetched successfully",
            data,
            pagination: {
                page,
                limit
            }
        });
    }
);

// Sync contacts
export const syncContacts = asyncHandler(
    async (req, res) => {

        const data = await service.syncContacts(
            req.user.id,
            req.validated.body.contacts
        );

        res.status(200).json({
            success: true,
            message: "Contacts synced successfully",
            data
        });
    }
);

// Rename contact
export const updateContact = asyncHandler(
    async (req, res) => {

        const data = await service.updateContact(
            req.user.id,
            req.validated.params.id,
            req.validated.body
        );

        res.status(200).json({
            success: true,
            message: "Contact updated successfully",
            data
        });
    }
);

// Delete contact
export const deleteContact = asyncHandler(

    async (req, res) => {

        const result = await service.deleteContact(

            req.user.id,

            req.validated.params.id

        );


        publishEndedLocations(

            result.endedSessions

        );


        res.status(200).json({

            success: true,

            message: "Contact removed successfully"

        });
    }
);

// Block user
export const blockUser = asyncHandler(

    async (req, res) => {

        const result = await service.blockUser(

            req.user.id,

            req.validated.body.userId

        );


        publishEndedLocations(

            result.endedSessions

        );


        res.status(200).json({

            success: true,

            message: "User blocked successfully"

        });
    }
);

// Unblock user
export const unblockUser = asyncHandler(
    async (req, res) => {

        await service.unblockUser(
            req.user.id,
            req.validated.params.userId
        );

        res.status(200).json({
            success: true,
            message: "User unblocked successfully"
        });
    }
);

// Get blocked users
export const getBlockedUsers = asyncHandler(
    async (req, res) => {

        const { page, limit } =
            req.validated.query;

        const data = await service.getBlockedUsers(
            req.user.id,
            page,
            limit
        );

        res.status(200).json({
            success: true,
            message: "Blocked users fetched successfully",
            data,
            pagination: {
                page,
                limit
            }
        });
    }
);
const publishEndedLocations = (sessions = []) => {

    if (!sessions.length) {

        return;
    }

    try {

        emitEndedLocations(

            getIO(),

            sessions

        );

    } catch {

        console.error(

            "Unable to broadcast location termination"

        );
    }
};
