export const liveLocationMigration = {

    version: "005_live_location",

    up: async (client) => {

        // 1. Extend existing messages table

        await client.query(`
            ALTER TABLE public.messages

            ADD COLUMN message_type VARCHAR(20)
                NOT NULL DEFAULT 'TEXT',

            ADD COLUMN location_latitude DOUBLE PRECISION,

            ADD COLUMN location_longitude DOUBLE PRECISION,

            ADD COLUMN location_accuracy DOUBLE PRECISION,

            ADD CONSTRAINT valid_message_type CHECK (
                message_type IN (
                    'TEXT',
                    'LOCATION',
                    'LIVE_LOCATION'
                )
            ),

            ADD CONSTRAINT valid_static_location CHECK (
                (
                    message_type = 'LOCATION'

                    AND location_latitude IS NOT NULL
                    AND location_longitude IS NOT NULL

                    AND location_latitude 
                        BETWEEN -90 AND 90

                    AND location_longitude 
                        BETWEEN -180 AND 180

                    AND (
                        location_accuracy IS NULL
                        OR location_accuracy 
                            BETWEEN 0 AND 100000
                    )
                )
                OR
                (
                    message_type IN ('TEXT', 'LIVE_LOCATION')

                    AND location_latitude IS NULL
                    AND location_longitude IS NULL
                    AND location_accuracy IS NULL
                )
            );
        `);


        // 2. Create live location sessions table

        await client.query(`

            CREATE TABLE public.live_location_sessions (

                id UUID PRIMARY KEY,

                message_id UUID NOT NULL UNIQUE
                    REFERENCES public.messages(id)
                    ON DELETE CASCADE,

                owner_session_id UUID NOT NULL,

                duration_seconds INTEGER NOT NULL
                    CHECK (
                        duration_seconds IN (
                            900,
                            3600,
                            28800
                        )
                    ),

                latitude DOUBLE PRECISION,

                longitude DOUBLE PRECISION,

                accuracy DOUBLE PRECISION,

                speed DOUBLE PRECISION,

                heading DOUBLE PRECISION,

                last_sequence BIGINT NOT NULL
                    DEFAULT 0
                    CHECK (last_sequence >= 0),

                recorded_at TIMESTAMPTZ,

                last_updated_at TIMESTAMPTZ,

                started_at TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                expires_at TIMESTAMPTZ NOT NULL,

                ended_at TIMESTAMPTZ,

                end_reason VARCHAR(30),

                CONSTRAINT valid_location_latitude
                    CHECK (
                        latitude BETWEEN -90 AND 90
                    ),

                CONSTRAINT valid_location_longitude
                    CHECK (
                        longitude BETWEEN -180 AND 180
                    ),

                CONSTRAINT valid_location_accuracy
                    CHECK (
                        accuracy BETWEEN 0 AND 100000
                    ),

                CONSTRAINT valid_location_speed
                    CHECK (
                        speed BETWEEN 0 AND 1000
                    ),

                CONSTRAINT valid_location_heading
                    CHECK (
                        heading >= 0 AND heading < 360
                    ),

                CONSTRAINT valid_sharing_duration
                    CHECK (
                        expires_at =
                            started_at +
                            duration_seconds * INTERVAL '1 second'
                    ),

                CONSTRAINT valid_end_reason
                    CHECK (
                        end_reason IN (
                            'STOPPED',
                            'EXPIRED',
                            'BLOCKED',
                            'CONTACT_REVOKED',
                            'SESSION_REVOKED',
                            'ACCOUNT_UNAVAILABLE'
                        )
                    ),

                CONSTRAINT valid_session_end
                    CHECK (
                        (
                            ended_at IS NULL
                            AND end_reason IS NULL
                        )
                        OR
                        (
                            ended_at IS NOT NULL
                            AND end_reason IS NOT NULL
                            AND ended_at >= started_at
                        )
                    ),

                CONSTRAINT valid_position_fields
                    CHECK (
                        (
                            latitude IS NULL
                            AND longitude IS NULL
                            AND accuracy IS NULL
                            AND speed IS NULL
                            AND heading IS NULL
                            AND recorded_at IS NULL
                        )
                        OR
                        (
                            latitude IS NOT NULL
                            AND longitude IS NOT NULL
                            AND recorded_at IS NOT NULL
                            AND last_updated_at IS NOT NULL
                            AND last_sequence > 0
                        )
                    ),

                CONSTRAINT ended_session_no_coordinates
                    CHECK (
                        ended_at IS NULL
                        OR latitude IS NULL
                    )
            );
        `);


        // 3. Create indexes

        await client.query(`

            CREATE INDEX idx_live_location_expiry

            ON public.live_location_sessions (
                expires_at
            )

            WHERE ended_at IS NULL;


            CREATE INDEX idx_live_location_owner_session

            ON public.live_location_sessions (
                owner_session_id
            )

            WHERE ended_at IS NULL;

        `);


        console.log(
            "Live location tables initialized"
        );
    }
};