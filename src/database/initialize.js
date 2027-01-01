import { log } from "../utils/logger.js";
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

import { familyMigration } from "./migrations/006_family_circles.js";

import { deviceMigration } from "./migrations/007_devices_tracking.js";

const migrations = [
    authMigration,
    chatMigration,
    contactsMigration,
    messageReceiptsMigration,
    liveLocationMigration,
    familyMigration,
    deviceMigration
];

export const initializeDatabase = async () => {

    const client = await pool.connect();

    let discard = false;
    try {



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

        const applied = await client.query("SELECT version FROM public.schema_migrations");
        const versions = new Set(applied.rows.map(row => row.version));
        for (const migration of migrations) {

            if (versions.has(migration.version)) continue;

            await migration.up(client);

            await client.query(
                `INSERT INTO public.schema_migrations
                    (version)
                 VALUES ($1)`,
                [migration.version]
            );


        }

        await seedAdmin(client);

        await client.query("COMMIT");

        log("log", "database_initialized");
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch {
            discard = true;
            throw error;
        }
        throw error;
    } finally {

        client.release(discard);
    }
};
