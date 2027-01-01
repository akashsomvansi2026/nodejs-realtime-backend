export const deviceMigration = {
  version: "007_devices_tracking",
  async up(db) {
    await db.query(`
            CREATE TABLE tracked_devices (
                id UUID PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(100) NOT NULL, credential_hash CHAR(64), paired_at TIMESTAMPTZ,
                enabled BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX tracked_devices_owner ON tracked_devices(owner_id);
            CREATE TABLE device_pairings (
                device_id UUID PRIMARY KEY REFERENCES tracked_devices(id) ON DELETE CASCADE,
                code_hash CHAR(64) UNIQUE NOT NULL, expires_at TIMESTAMPTZ NOT NULL
            );
            CREATE TABLE device_positions (
                device_id UUID NOT NULL REFERENCES tracked_devices(id) ON DELETE CASCADE,
                sample_id UUID NOT NULL, latitude DOUBLE PRECISION NOT NULL CHECK(latitude BETWEEN -90 AND 90),
                longitude DOUBLE PRECISION NOT NULL CHECK(longitude BETWEEN -180 AND 180),
                accuracy DOUBLE PRECISION CHECK(accuracy >= 0), recorded_at TIMESTAMPTZ NOT NULL,
                received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(device_id, sample_id)
            );
            CREATE INDEX device_positions_history ON device_positions(device_id, recorded_at DESC, sample_id DESC);
            CREATE TABLE device_geofences (
                id UUID PRIMARY KEY, device_id UUID NOT NULL REFERENCES tracked_devices(id) ON DELETE CASCADE,
                name VARCHAR(100) NOT NULL, latitude DOUBLE PRECISION NOT NULL CHECK(latitude BETWEEN -90 AND 90),
                longitude DOUBLE PRECISION NOT NULL CHECK(longitude BETWEEN -180 AND 180),
                radius_m INTEGER NOT NULL CHECK(radius_m BETWEEN 25 AND 10000), inside BOOLEAN
            );
            CREATE INDEX device_geofences_device ON device_geofences(device_id);
            CREATE TABLE device_alerts (
                id UUID PRIMARY KEY, device_id UUID NOT NULL REFERENCES tracked_devices(id) ON DELETE CASCADE,
                fence_id UUID REFERENCES device_geofences(id) ON DELETE SET NULL, fence_name VARCHAR(100) NOT NULL,
                event VARCHAR(10) NOT NULL CHECK(event IN ('entered','exited')), recorded_at TIMESTAMPTZ NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX device_alerts_device ON device_alerts(device_id, created_at DESC);
            CREATE TABLE device_push_tokens (
                id UUID PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                session_id UUID NOT NULL, token TEXT UNIQUE NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE device_push_outbox (
                alert_id UUID NOT NULL REFERENCES device_alerts(id) ON DELETE CASCADE,
                token_id UUID NOT NULL REFERENCES device_push_tokens(id) ON DELETE CASCADE,
                attempts INTEGER NOT NULL DEFAULT 0, next_attempt TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                status VARCHAR(12) NOT NULL DEFAULT 'pending', PRIMARY KEY(alert_id, token_id)
            );
            CREATE INDEX device_push_pending ON device_push_outbox(next_attempt) WHERE status='pending';
        `);
  },
};
