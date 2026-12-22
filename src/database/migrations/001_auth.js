export const authMigration = {

    version: "001_auth",

    up: async (client) => {

        await client.query(`
            ALTER TABLE public.users

            ADD COLUMN IF NOT EXISTS
                password_hash TEXT,

            ADD COLUMN IF NOT EXISTS
                role VARCHAR(20) NOT NULL DEFAULT 'user',

            ADD COLUMN IF NOT EXISTS
                is_active BOOLEAN NOT NULL DEFAULT TRUE;
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS
                public.refresh_tokens (

                id UUID PRIMARY KEY,

                user_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                token_hash VARCHAR(64) UNIQUE NOT NULL,

                family_id UUID NOT NULL,

                expires_at TIMESTAMPTZ NOT NULL,

                revoked_at TIMESTAMPTZ,

                created_at TIMESTAMPTZ
                    NOT NULL DEFAULT NOW()
            );
        `);

        await client.query(`
            CREATE INDEX IF NOT EXISTS
                idx_refresh_tokens_user_id
            ON public.refresh_tokens(user_id);
        `);

        await client.query(`
            CREATE INDEX IF NOT EXISTS
                idx_refresh_tokens_family_id
            ON public.refresh_tokens(family_id);
        `);
    }
};