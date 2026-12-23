import { pool } from "../config/database.js";
import {
    normalizePhone
} from "../utils/phone.js";
const PUBLIC_COLUMNS = `
    id,
    name,
    email,
    phone,
    role,
    is_active,
    created_at,
    updated_at
`;

// Create user
export const createUser = async (
    name,
    email,
    phone,
    passwordHash
) => {

    const result = await pool.query(

        `INSERT INTO public.users (
            name,
            email,
            phone,
            password_hash,
            role,
            is_active
        )

        VALUES ($1, $2, $3, $4, 'user', TRUE)

        RETURNING ${PUBLIC_COLUMNS}`,

        [
            name,
            email,
            normalizePhone(phone),
            passwordHash
        ]
    );

    return result.rows[0];
};

// Get all users
export const getAllUsers = async () => {

    const result = await pool.query(

        `SELECT ${PUBLIC_COLUMNS}
         FROM public.users
         ORDER BY id DESC`
    );

    return result.rows;
};

// Get user by ID
export const getUserById = async (id) => {

    const result = await pool.query(

        `SELECT ${PUBLIC_COLUMNS}
         FROM public.users
         WHERE id = $1`,

        [id]
    );

    return result.rows[0];
};

// Update user

export const updateUser = async (
    id,
    name,
    email,
    phone
) => {

    const result = await pool.query(

        `UPDATE public.users

         SET name = $1,
             email = $2,
             phone = $3,
             updated_at = NOW()

         WHERE id = $4

         RETURNING ${PUBLIC_COLUMNS}`,

        [
            name,
            email,
            normalizePhone(phone),
            id
        ]
    );

    return result.rows[0];
};

// Delete user
export const deleteUser = async (id) => {

    const result = await pool.query(

        `DELETE FROM public.users
         WHERE id = $1
         RETURNING ${PUBLIC_COLUMNS}`,

        [id]
    );

    return result.rows[0];
};