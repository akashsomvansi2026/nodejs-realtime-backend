import { randomUUID } from "node:crypto";

import { pool } from "../config/database.js";

import * as repository
    from "../repositories/auth.repository.js";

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

import { AppError } from "../utils/AppError.js";

const dummyHash = await hashPassword(randomUUID());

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

// Register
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

// Login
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

    const tokens = await issueTokens(
        user.id,
        randomUUID(),
        getRefreshExpiry()
    );

    return {
        user: publicUser(user),
        ...tokens
    };
};

// Refresh token
export const refresh = async (refreshToken) => {

    const tokenHash = hashRefreshToken(refreshToken);

    const initial =
        await repository.findRefreshToken(tokenHash);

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

            await repository.revokeTokenFamily(
                storedToken.family_id,
                client
            );

            await client.query("COMMIT");

            transactionOpen = false;

            throw new AppError(
                "Session revoked. Please login again",
                401
            );
        }

        if (
            new Date(storedToken.expires_at) <= new Date()
        ) {

            throw new AppError(
                "Refresh token expired",
                401
            );
        }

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

        await repository.revokeRefreshToken(
            storedToken.id,
            client
        );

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

// Logout
export const logout = async (refreshToken) => {

    const tokenHash = hashRefreshToken(refreshToken);

    const storedToken =
        await repository.findRefreshToken(tokenHash);

    if (!storedToken) {
        return;
    }

    const client = await pool.connect();

    try {

        await client.query("BEGIN");

        await repository.lockTokenFamily(
            storedToken.family_id,
            client
        );

        await repository.revokeTokenFamily(
            storedToken.family_id,
            client
        );

        await client.query("COMMIT");

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();
    }
};