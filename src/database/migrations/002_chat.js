export const chatMigration = {

    version: "002_chat",

    up: async (client) => {

        await client.query(`
            CREATE TABLE IF NOT EXISTS public.conversations (

                id UUID PRIMARY KEY,

                user_one_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                user_two_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                created_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                CONSTRAINT unique_conversation
                    UNIQUE (user_one_id, user_two_id),

                CONSTRAINT valid_conversation_users
                    CHECK (user_one_id < user_two_id)
            );
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS public.messages (

                id UUID PRIMARY KEY,

                conversation_id UUID NOT NULL
                    REFERENCES public.conversations(id)
                    ON DELETE CASCADE,

                sender_id INTEGER NOT NULL
                    REFERENCES public.users(id)
                    ON DELETE CASCADE,

                client_message_id UUID NOT NULL,

                message TEXT NOT NULL,

                created_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                CONSTRAINT unique_client_message
                    UNIQUE (sender_id, client_message_id),

                CONSTRAINT valid_message_length
                    CHECK (
                        CHAR_LENGTH(message)
                        BETWEEN 1 AND 2000
                    )
            );
        `);

        await client.query(`
            CREATE INDEX IF NOT EXISTS
                idx_messages_conversation
            ON public.messages (
                conversation_id,
                created_at DESC,
                id DESC
            );

            CREATE INDEX IF NOT EXISTS
                idx_conversations_user_two
            ON public.conversations(user_two_id);
        `);

        console.log("Chat tables initialized");
    }
};