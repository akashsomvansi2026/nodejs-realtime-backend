import { pool } from "../config/database.js";

import * as repository
    from "../repositories/user.repository.js";

import * as authRepository
    from "../repositories/auth.repository.js";

import * as locationRepository
    from "../repositories/location.repository.js";

import {
    formatSession
} from "./location.service.js";

import {
    hashPassword
} from "../utils/password.js";

import {
    AppError
} from "../utils/AppError.js";


// Create user
export const createUser = async (data) => {

    const passwordHash = await hashPassword(
        data.password
    );

    return repository.createUser(

        data.name,

        data.email,

        data.phone ?? null,

        passwordHash
    );
};


// Get all users
export const getAllUsers = async () => {

    return repository.getAllUsers();
};


// Get user by ID
export const getUserById = async (id) => {

    return repository.getUserById(id);
};


// Update user
export const updateUser = async (id, data) => {

    return repository.updateUser(

        id,

        data.name,

        data.email,

        data.phone ?? null
    );
};


// Activate or deactivate user
export const changeUserStatus = async (
    id,
    isActive,
    adminId
) => {

    // Prevent self-deactivation
    if (
        Number(id) === Number(adminId) &&
        !isActive
    ) {

        throw new AppError(
            "You cannot deactivate your own account",
            403
        );
    }


    const client = await pool.connect();

    let transactionOpen = false;

    try {

        await client.query("BEGIN");

        transactionOpen = true;


        // Lock the target user
        const existingUser =
            await repository.lockUserForStatus(
                id,
                client
            );


        if (!existingUser) {

            throw new AppError(
                "User not found",
                404
            );
        }


        // Protect administrator accounts
        if (
            existingUser.role === "admin" &&
            !isActive
        ) {

            throw new AppError(
                "Administrator account cannot be deactivated",
                403
            );
        }


        // Update account status
        const user =
            existingUser.is_active === isActive
                ? existingUser
                : await repository.updateUserStatus(

                    id,

                    isActive,

                    client
                );


        let revokedFamilyIds = [];

        const endedSessions = [];


        // Deactivation
        if (!isActive) {

            // Revoke all authentication sessions
            revokedFamilyIds =
                await authRepository.revokeAllUserSessions(

                    id,

                    client
                );


            // Stop all active live locations
            const endedLocations =
                await locationRepository.endLiveSessionsForUser(

                    id,

                    client
                );


            // Prepare safe socket payloads
            for (const location of endedLocations) {

                const session =
                    await locationRepository.findSessionIdentity(

                        location.id,

                        id,

                        client
                    );

                if (session) {

                    endedSessions.push(
                        formatSession(session)
                    );
                }
            }
        }


        await client.query("COMMIT");

        transactionOpen = false;


        return {

            user,

            revokedFamilyIds,

            endedSessions
        };

    } catch (error) {

        if (transactionOpen) {

            await client.query("ROLLBACK");
        }

        throw error;

    } finally {

        client.release();
    }
};


// Delete user
export const deleteUser = async (id) => {

    return repository.deleteUser(id);
};