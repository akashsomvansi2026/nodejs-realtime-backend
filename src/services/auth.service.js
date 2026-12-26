import { randomUUID } from "node:crypto";

import { pool } from "../config/database.js";

import * as repository
    from "../repositories/auth.repository.js";

import * as locationRepository
    from "../repositories/location.repository.js";

import {
    lockAccountsForUse
} from "../repositories/user.repository.js";

import {
    formatSession
} from "./location.service.js";

import {
    hashPassword,
    verifyPassword
} from "../utils/password.js";

import {
    generateAccessToken,
    generateRefreshToken,
    hashRefreshToken,
    getRefreshExpiry
} from "../utils/token.js";

import {
    AppError
} from "../utils/AppError.js";


// Dummy password hash for invalid login attempts
const dummyHash = await hashPassword(randomUUID());


// Safe public user response
const publicUser = (user) => ({

    id: user.id,

    name: user.name,

    email: user.email,

    phone: user.phone,

    role: user.role
});


// Generate access and refresh tokens
const issueTokens = async (
    userId,
    familyId,
    expiresAt,
    db = pool
) => {

    const refreshToken = generateRefreshToken();

    const accessToken = generateAccessToken(
        userId,
        familyId
    );

    await repository.saveRefreshToken({

        id: randomUUID(),

        userId,

        familyId,

        tokenHash: hashRefreshToken(refreshToken),

        expiresAt

    }, db);

    return {

        accessToken,

        refreshToken,

        tokenType: "Bearer"
    };
};


// Revoke authentication session
// and stop associated live location sharing
const revokeSessionAndLocations = async (
    userId,
    familyId,
    client
) => {

    await repository.revokeTokenFamily(

        familyId,

        client
    );


    const endedLocations =
        await locationRepository.endLiveSessionsForAuthSession(

            userId,

            familyId,

            client
        );


    const endedSessions = [];


    for (const location of endedLocations) {

        const session =
            await locationRepository.findSessionIdentity(

                location.id,

                userId,

                client
            );

        if (session) {

            endedSessions.push(
                formatSession(session)
            );
        }
    }


    return {

        userId,

        revokedSessionId: familyId,

        endedSessions
    };
};


// Register user
export const register = async (data) => {

    const passwordHash = await hashPassword(
        data.password
    );


    const user = await repository.createUser({

        name: data.name,

        email: data.email,

        phone: data.phone ?? null,

        passwordHash
    });


    return publicUser(user);
};


// Login user
export const login = async (data) => {

    const user = await repository.findUserByEmail(
        data.email
    );


    const validPassword = await verifyPassword(

        data.password,

        user?.password_hash || dummyHash
    );


    if (
        !user ||
        !user.password_hash ||
        !validPassword ||
        !user.is_active
    ) {

        throw new AppError(

            "Invalid email or password",

            401
        );
    }


    const client = await pool.connect();

    let transactionOpen = false;


    try {

        await client.query("BEGIN");

        transactionOpen = true;


        // Lock account during login
        const accounts = await lockAccountsForUse(

            [user.id],

            client
        );


        if (!accounts[0]?.is_active) {

            throw new AppError(

                "Account unavailable",

                401
            );
        }


        // Get latest user details
        const currentUser =
            await repository.findUserById(

                user.id,

                client
            );


        if (!currentUser || !currentUser.is_active) {

            throw new AppError(

                "Account unavailable",

                401
            );
        }


        // Create new authentication session
        const tokens = await issueTokens(

            currentUser.id,

            randomUUID(),

            getRefreshExpiry(),

            client
        );


        await client.query("COMMIT");

        transactionOpen = false;


        return {

            user: publicUser(currentUser),

            ...tokens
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


// Refresh authentication token
export const refresh = async (refreshToken) => {

    const tokenHash = hashRefreshToken(
        refreshToken
    );


    const initial =
        await repository.findRefreshToken(
            tokenHash
        );


    if (!initial) {

        throw new AppError(

            "Invalid refresh token",

            401
        );
    }


    const client = await pool.connect();

    let transactionOpen = false;


    try {

        await client.query("BEGIN");

        transactionOpen = true;


        // Lock account before acquiring token family lock
        const accounts = await lockAccountsForUse(

            [initial.user_id],

            client
        );


        if (!accounts[0]?.is_active) {

            throw new AppError(

                "Account unavailable",

                401
            );
        }


        // Prevent concurrent token rotation
        await repository.lockTokenFamily(

            initial.family_id,

            client
        );


        const storedToken =
            await repository.findRefreshToken(

                tokenHash,

                client
            );


        if (!storedToken) {

            throw new AppError(

                "Invalid refresh token",

                401
            );
        }


        // Detect reused refresh token
        if (storedToken.revoked_at) {

            const revocation =
                await revokeSessionAndLocations(

                    storedToken.user_id,

                    storedToken.family_id,

                    client
                );


            await client.query("COMMIT");

            transactionOpen = false;


            const error = new AppError(

                "Session revoked. Please login again",

                401
            );


            // Internal metadata for Socket.IO notification
            error.revocation = revocation;


            throw error;
        }


        // Check refresh token expiry
        if (
            new Date(storedToken.expires_at) <= new Date()
        ) {

            throw new AppError(

                "Refresh token expired",

                401
            );
        }


        // Check latest account status
        const user = await repository.findUserById(

            storedToken.user_id,

            client
        );


        if (!user || !user.is_active) {

            throw new AppError(

                "Account unavailable",

                401
            );
        }


        // Revoke previous refresh token
        await repository.revokeRefreshToken(

            storedToken.id,

            client
        );


        // Generate new tokens using same session family
        const tokens = await issueTokens(

            user.id,

            storedToken.family_id,

            storedToken.expires_at,

            client
        );


        await client.query("COMMIT");

        transactionOpen = false;


        return tokens;

    } catch (error) {

        if (transactionOpen) {

            await client.query("ROLLBACK");
        }

        throw error;

    } finally {

        client.release();
    }
};


// Logout user
export const logout = async (refreshToken) => {

    const tokenHash = hashRefreshToken(
        refreshToken
    );


    const storedToken =
        await repository.findRefreshToken(
            tokenHash
        );


    // Idempotent logout
    if (!storedToken) {

        return null;
    }


    const client = await pool.connect();

    let transactionOpen = false;


    try {

        await client.query("BEGIN");

        transactionOpen = true;


        await repository.lockTokenFamily(

            storedToken.family_id,

            client
        );


        // Revoke JWT session and stop live locations
        const revocation =
            await revokeSessionAndLocations(

                storedToken.user_id,

                storedToken.family_id,

                client
            );


        await client.query("COMMIT");

        transactionOpen = false;


        return revocation;

    } catch (error) {

        if (transactionOpen) {

            await client.query("ROLLBACK");
        }

        throw error;

    } finally {

        client.release();
    }
};