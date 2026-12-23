import "dotenv/config";

import { pool } from "../../config/database.js";
import { hashPassword } from "../../utils/password.js";
import {
    normalizePhone
} from "../../utils/phone.js";
export const seedAdmin = async (db = pool) => {

    if (process.env.ADMIN_SEED_ENABLED !== "true") {
        return;
    }

    const name = process.env.ADMIN_NAME?.trim();
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
   const phone = normalizePhone(
    process.env.ADMIN_PHONE || null
);

    // Validate configuration
    if (!name) {
        throw new Error("ADMIN_NAME is missing in .env");
    }

    if (!email) {
        throw new Error("ADMIN_EMAIL is missing in .env");
    }

    if (!password) {
        throw new Error("ADMIN_PASSWORD is missing in .env");
    }

    if (password.length < 15 || password.length > 128) {
        throw new Error(
            "ADMIN_PASSWORD must contain 15 to 128 characters"
        );
    }

    if ([
        "REPLACE_WITH_STRONG_UNIQUE_PASSWORD",
        "YOUR_GENERATED_PASSWORD"
    ].includes(password)) {
        throw new Error("Replace admin password placeholder");
    }

    // Check existing admin
    const result = await db.query(
        `SELECT id, role, is_active, password_hash
         FROM public.users
         WHERE email = $1`,
        [email]
    );

    if (result.rows.length > 0) {

        const user = result.rows[0];

        if (
            user.role !== "admin" ||
            !user.is_active ||
            !user.password_hash
        ) {
            throw new Error(
                "Admin email belongs to an unsuitable existing account"
            );
        }

        console.log("Default admin already exists");

        return;
    }

    // Hash admin password
    const passwordHash = await hashPassword(password);

    // Insert admin into database
    await db.query(
        `INSERT INTO public.users (
            name,
            email,
            phone,
            password_hash,
            role,
            is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6)`,
        [
            name,
            email,
            phone,
            passwordHash,
            "admin",
            true
        ]
    );

    console.log("Default admin created successfully");
};