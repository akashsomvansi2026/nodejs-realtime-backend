import { pool } from "../../config/database.js";

export const createUsersTable = async (db = pool) => {

    console.log("Creating users table...");

    await db.query(`
        CREATE TABLE IF NOT EXISTS public.users (

            id INTEGER GENERATED ALWAYS AS IDENTITY
                PRIMARY KEY,

            name VARCHAR(100) NOT NULL,

            email VARCHAR(255) UNIQUE NOT NULL,

            phone VARCHAR(15),

            created_at TIMESTAMPTZ
                DEFAULT CURRENT_TIMESTAMP,

            updated_at TIMESTAMPTZ
                DEFAULT CURRENT_TIMESTAMP
        );
    `);

    console.log("Users table created or already exists");
};