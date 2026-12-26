import { pool } from "../config/database.js";

import {
    createUsersTable
} from "./tables/user.table.js";

import {
    authMigration
} from "./migrations/001_auth.js";

import {
    chatMigration
} from "./migrations/002_chat.js";

import {
    contactsMigration
} from "./migrations/003_contacts.js";
import { messageReceiptsMigration } from "./migrations/004_message_receipts.js";

import {
    seedAdmin
} from "./seeders/admin.seeder.js";
import {
    liveLocationMigration
} from "./migrations/005_live_location.js";

const migrations = [
    authMigration,
    chatMigration,
    contactsMigration,
    messageReceiptsMigration,
    liveLocationMigration
];

export const initializeDatabase = async () => {

    const client = await pool.connect();

    try {

        console.log("Initializing database...");

        await client.query("BEGIN");

        await client.query(
            "SELECT pg_advisory_xact_lock($1)",
            [724001]
        );

        await createUsersTable(client);

        await client.query(`
            CREATE TABLE IF NOT EXISTS
                public.schema_migrations (

                version VARCHAR(100) PRIMARY KEY,

                applied_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW()
            )
        `);

        for (const migration of migrations) {

            const result = await client.query(
                `SELECT version
                 FROM public.schema_migrations
                 WHERE version = $1`,
                [migration.version]
            );

            if (result.rowCount > 0) {

                console.log(
                    `Migration already applied: ${migration.version}`
                );

                continue;
            }

            await migration.up(client);

            await client.query(
                `INSERT INTO public.schema_migrations
                    (version)
                 VALUES ($1)`,
                [migration.version]
            );

            console.log(
                `Migration executed: ${migration.version}`
            );
        }

        await seedAdmin(client);

        await client.query("COMMIT");

        console.log(
            "Database initialization completed"
        );

    } catch (error) {

        await client.query("ROLLBACK");

        console.error(
            "Database initialization failed:",
            error.message
        );

        throw error;

    } finally {

        client.release();
    }
};
