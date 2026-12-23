export const messageReceiptsMigration = {
    version: "004_message_receipts",

    up: async (client) => {
        await client.query(`
            ALTER TABLE public.conversations
                ADD COLUMN receipt_revision BIGINT NOT NULL DEFAULT 0;

            ALTER TABLE public.messages
                ADD COLUMN delivered_at TIMESTAMPTZ,
                ADD COLUMN read_at TIMESTAMPTZ,
                ADD COLUMN sequence BIGINT;

            CREATE SEQUENCE public.message_sequence AS BIGINT;
            ALTER SEQUENCE public.message_sequence OWNED BY public.messages.sequence;

            WITH ordered AS (
                SELECT id, row_number() OVER (ORDER BY created_at, id) AS seq
                FROM public.messages
            )
            UPDATE public.messages m SET sequence = ordered.seq
            FROM ordered WHERE m.id = ordered.id;

            SELECT setval('public.message_sequence',
                COALESCE((SELECT MAX(sequence) FROM public.messages), 0) + 1, false);

            ALTER TABLE public.messages
                ALTER COLUMN sequence SET DEFAULT nextval('public.message_sequence'),
                ALTER COLUMN sequence SET NOT NULL,
                ADD CONSTRAINT message_sequence_unique UNIQUE (sequence),
                ADD CONSTRAINT message_read_implies_delivery CHECK (
                    read_at IS NULL OR (delivered_at IS NOT NULL AND delivered_at <= read_at)
                );

            CREATE INDEX idx_messages_conversation_sequence
                ON public.messages (conversation_id, sequence DESC);

            CREATE INDEX idx_messages_unread
                ON public.messages (conversation_id, sender_id, sequence)
                WHERE read_at IS NULL;
        `);
    }
};
