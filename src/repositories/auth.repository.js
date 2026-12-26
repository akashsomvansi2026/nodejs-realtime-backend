import { pool } from "../config/database.js";
import {
    normalizePhone
} from "../utils/phone.js";
export const createUser = async ({
    name,
    email,
    phone,
    passwordHash
}) => {

    const result = await pool.query(

        `INSERT INTO public.users
            (
                name,
                email,
                phone,
                password_hash
            )

         VALUES ($1, $2, $3, $4)

         RETURNING
            id, name, email, phone,
            role, is_active, created_at`,

        [
            name,
            email,
            normalizePhone(phone),
            passwordHash
        ]
    );

    return result.rows[0];
};

export const findUserByEmail = async (email) => {

    const result = await pool.query(
        `SELECT id, name, email, phone,
                password_hash, role, is_active
         FROM public.users
         WHERE email = $1`,

        [email]
    );

    return result.rows[0];
};

export const findUserById = async (
    id,
    db = pool
) => {

    const result = await db.query(
        `SELECT id, name, email, phone,
                role, is_active, created_at
         FROM public.users
         WHERE id = $1`,

        [id]
    );

    return result.rows[0];
};

export const saveRefreshToken = async (
    token,
    db = pool
) => {

    await db.query(
        `INSERT INTO public.refresh_tokens
            (id, user_id, token_hash,
             family_id, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,

        [
            token.id,
            token.userId,
            token.tokenHash,
            token.familyId,
            token.expiresAt
        ]
    );
};

export const findRefreshToken = async (
    tokenHash,
    db = pool
) => {

    const result = await db.query(
        `SELECT *
         FROM public.refresh_tokens
         WHERE token_hash = $1`,

        [tokenHash]
    );

    return result.rows[0];
};

export const lockTokenFamily = async (
    familyId,
    client
) => {

    await client.query(
        `SELECT pg_advisory_xact_lock(
            hashtextextended($1::text, 0)
        )`,

        [familyId]
    );
};

export const revokeRefreshToken = async (
    id,
    client
) => {

    await client.query(
        `UPDATE public.refresh_tokens
         SET revoked_at = NOW()
         WHERE id = $1
         AND revoked_at IS NULL`,

        [id]
    );
};

export const revokeTokenFamily = async (
    familyId,
    db = pool
) => {

    await db.query(
        `UPDATE public.refresh_tokens
         SET revoked_at = NOW()
         WHERE family_id = $1
         AND revoked_at IS NULL`,

        [familyId]
    );
};

export const findActiveSession = async (
    userId,
    familyId
) => {

    const result = await pool.query(
        `SELECT id
         FROM public.refresh_tokens
         WHERE user_id = $1
         AND family_id = $2
         AND revoked_at IS NULL
         AND expires_at > NOW()
         LIMIT 1`,

        [userId, familyId]
    );

    return result.rows[0];
};
// Revoke all authentication sessions of a user
export const revokeAllUserSessions = async (
    userId,
    client
) => {

    await client.query(

        `UPDATE public.refresh_tokens

         SET revoked_at = NOW()

         WHERE user_id = $1
         AND revoked_at IS NULL`,

        [userId]
    );


    const result = await client.query(

        `SELECT DISTINCT family_id
         FROM public.refresh_tokens
         WHERE user_id = $1`,

        [userId]
    );

    return result.rows.map(
        row => row.family_id
    );
};
