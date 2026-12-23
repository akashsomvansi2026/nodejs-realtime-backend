import { normalizePhone } from "../../utils/phone.js";

export const contactsMigration = {

    version: "003_contacts",

    up: async (client) => {

        // Prevent concurrent changes during migration
        await client.query(`
            LOCK TABLE public.users
            IN ACCESS EXCLUSIVE MODE
        `);

        // Read existing user phone numbers
        const result = await client.query(`
            SELECT id, phone
            FROM public.users
            WHERE phone IS NOT NULL
            ORDER BY id
        `);

        const normalizedUsers = [];
        const phoneOwners = new Map();

        // Validate existing records before modifying them
        for (const user of result.rows) {

            let phone;

            try {
                phone = normalizePhone(user.phone);
            } catch {
                throw new Error(
                    `Invalid existing phone for user ID ${user.id}`
                );
            }

            if (phone !== null && phoneOwners.has(phone)) {

                throw new Error(
                    `Duplicate mobile numbers found for users ` +
                    `${phoneOwners.get(phone)} and ${user.id}`
                );
            }

            if (phone !== null) {
                phoneOwners.set(phone, user.id);
            }

            normalizedUsers.push({
                id: user.id,
                phone
            });
        }

        // E.164 supports up to 15 digits plus "+"
        await client.query(`
            ALTER TABLE public.users
            ALTER COLUMN phone TYPE VARCHAR(16)
        `);

        // Normalize existing mobile numbers
        for (const user of normalizedUsers) {

            await client.query(
                `UPDATE public.users
                 SET phone = $1
                 WHERE id = $2`,
                [user.phone, user.id]
            );
        }

        // Prevent duplicate registered phone numbers
        await client.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS
                idx_users_unique_phone
            ON public.users(phone)
        `);

        // Require international phone format
        await client.query(`
            ALTER TABLE public.users

            ADD CONSTRAINT users_phone_e164_check

            CHECK (
                phone IS NULL
                OR phone ~ '^[+][1-9][0-9]{1,14}$'
            )
        `);

        // Personal contact lists
        await client.query(`
            CREATE TABLE IF NOT EXISTS public.contacts (

                id UUID PRIMARY KEY,

                owner_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                contact_user_id INTEGER
                    REFERENCES public.users(id)
                    ON DELETE SET NULL,

                contact_name VARCHAR(100) NOT NULL,

                contact_phone VARCHAR(16) NOT NULL,

                created_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                updated_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                CONSTRAINT unique_owner_contact
                    UNIQUE (owner_id, contact_phone),

                CONSTRAINT no_self_contact
                    CHECK (owner_id <> contact_user_id),

                CONSTRAINT contact_phone_e164
                    CHECK (
                        contact_phone ~ '^[+][1-9][0-9]{1,14}$'
                    )
            )
        `);

        // Blocked users
        await client.query(`
            CREATE TABLE IF NOT EXISTS public.blocked_users (

                blocker_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                blocked_user_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                created_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                PRIMARY KEY (
                    blocker_id,
                    blocked_user_id
                ),

                CONSTRAINT no_self_block
                    CHECK (
                        blocker_id <> blocked_user_id
                    )
            )
        `);

        // Improve contact lookup performance
        await client.query(`
            CREATE INDEX IF NOT EXISTS
                idx_contacts_owner_user
            ON public.contacts(
                owner_id,
                contact_user_id
            );

            CREATE INDEX IF NOT EXISTS
                idx_contacts_contact_user
            ON public.contacts(contact_user_id);

            CREATE INDEX IF NOT EXISTS
                idx_blocked_users_reverse
            ON public.blocked_users(blocked_user_id)
        `);

        console.log(
            "Contact system tables initialized successfully"
        );
    }
};