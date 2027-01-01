import { createHash, createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { pool } from "../config/database.js";
import { authConfig } from "../config/auth.config.js";
import { AppError } from "../utils/AppError.js";
import { getIO } from "../sockets/index.js";
import { SOCKET_ROOMS } from "../constants/socket.rooms.js";
import { log, errorFields } from "../utils/logger.js";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const secret = () => randomBytes(32).toString("base64url");
const pairingDigest = (code) => /^[0-9]{6,8}$/.test(code)
  ? createHmac("sha256", authConfig.accessSecret).update(`device-pairing:${code}`).digest("hex")
  : digest(code);
const one = async (db, sql, args) => (await db.query(sql, args)).rows[0];

async function transaction(run) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const value = await run(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}

async function owned(db, user, id, lock = false) {
  return one(
    db,
    `SELECT id, owner_id, name, enabled, paired_at, created_at FROM tracked_devices WHERE id=$1 AND owner_id=$2 ${lock ? "FOR UPDATE" : ""}`,
    [id, user],
  );
  if (!device) throw new AppError("Device unavailable", 404);
  return device;
}

export async function listDevices(user) {
  return (
    await pool.query(
      `SELECT d.id,d.name,d.enabled,d.paired_at,d.created_at,p.latitude,p.longitude,p.accuracy,p.recorded_at,p.received_at
        FROM tracked_devices d LEFT JOIN LATERAL (SELECT * FROM device_positions WHERE device_id=d.id ORDER BY recorded_at DESC,sample_id DESC LIMIT 1) p ON true
        WHERE owner_id=$1 ORDER BY d.created_at DESC`,
      [user],
    )
  ).rows;
}

export async function createDevice(user, name) {
  return one(
    pool,
    "INSERT INTO tracked_devices(id,owner_id,name) VALUES($1,$2,$3) RETURNING id,name,enabled,paired_at,created_at",
    [randomUUID(), user, name],
  );
}

export async function updateDevice(user, id, { name, enabled }) {
  const row = await one(
    pool,
    "UPDATE tracked_devices SET name=COALESCE($3,name), enabled=COALESCE($4,enabled) WHERE id=$1 AND owner_id=$2 RETURNING id,name,enabled,paired_at",
    [id, user, name ?? null, enabled ?? null],
  );
  if (!row) throw new AppError("Device unavailable", 404);
  return row;
}

export async function revokeDevice(user, id) {
  return transaction(async (db) => {
    await owned(db, user, id, true);
    await db.query("DELETE FROM device_pairings WHERE device_id=$1", [id]);
    return one(
      db,
      "UPDATE tracked_devices SET credential_hash=NULL,paired_at=NULL,enabled=false WHERE id=$1 RETURNING id,name,enabled,paired_at",
      [id],
    );
  });
}

export async function createPairing(user, id) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = randomInt(0, 1000000).toString().padStart(6, "0");
    try {
      return await transaction(async (db) => {
        await owned(db, user, id, true);
        const codeHash = pairingDigest(code);
        await db.query("DELETE FROM device_pairings WHERE code_hash=$1 AND expires_at<=NOW() AND device_id<>$2", [codeHash, id]);
        const row = await one(
          db,
          `INSERT INTO device_pairings(device_id,code_hash,expires_at) VALUES($1,$2,NOW()+interval '10 minutes')
            ON CONFLICT(device_id) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at RETURNING expires_at`,
          [id, codeHash],
        );
        return { code, expiresAt: row.expires_at };
      });
    } catch (error) {
      if (error.code !== "23505") throw error;
    }
  }
  throw new AppError("Unable to allocate pairing code. Try again.", 503);
}
export async function redeemPairing(code) {
  const credential = secret();
  const paired = await transaction(async (db) => {
    const pair = await one(
      db,
      "SELECT device_id FROM device_pairings WHERE code_hash=$1 AND expires_at>NOW()",
      [pairingDigest(code)],
    );
    if (!pair) throw new AppError("Invalid or expired pairing code", 400);
    await db.query("SELECT id FROM tracked_devices WHERE id=$1 FOR UPDATE", [
      pair.device_id,
    ]);
    const used = await one(
      db,
      "DELETE FROM device_pairings WHERE device_id=$1 AND code_hash=$2 AND expires_at>NOW() RETURNING device_id",
      [pair.device_id, pairingDigest(code)],
    );
    if (!used) throw new AppError("Invalid or expired pairing code", 400);
    return one(
      db,
      "UPDATE tracked_devices SET credential_hash=$2,paired_at=NOW(),enabled=true WHERE id=$1 RETURNING id,owner_id,name,paired_at,enabled",
      [pair.device_id, digest(credential)],
    );
  });
  try {
    getIO().to(SOCKET_ROOMS.user(paired.owner_id)).emit("device:paired", { id: paired.id, name: paired.name, paired_at: paired.paired_at, enabled: paired.enabled });
  } catch (error) {
    log("error", "device_paired_socket_delivery_failed", errorFields(error));
  }
  return { id: paired.id, name: paired.name, credential };
}

export function distanceMeters(a, b) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude),
    dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export async function recordPosition(id, credential, position) {
  const result = await transaction(async (db) => {
    return one(
      db,
      "SELECT id,owner_id FROM tracked_devices WHERE id=$1 AND credential_hash=$2 AND enabled AND EXISTS(SELECT 1 FROM users u WHERE u.id=tracked_devices.owner_id AND u.is_active) FOR UPDATE",
      [id, digest(credential)],
    );
    if (!device)
      throw new AppError("Invalid or revoked device credential", 401);
    const latest = await one(
      db,
      "SELECT recorded_at,sample_id FROM device_positions WHERE device_id=$1 ORDER BY recorded_at DESC,sample_id DESC LIMIT 1",
      [id],
    );
    const sample = await one(
      db,
      `INSERT INTO device_positions(device_id,sample_id,latitude,longitude,accuracy,recorded_at) VALUES($1,$2,$3,$4,$5,$6)
            ON CONFLICT DO NOTHING RETURNING *`,
      [
        id,
        position.sampleId,
        position.latitude,
        position.longitude,
        position.accuracy ?? null,
        position.recordedAt,
      ],
    );
    if (!sample) return { duplicate: true };
    const current =
      !latest ||
      sample.recorded_at > latest.recorded_at ||
      (sample.recorded_at.getTime() === latest.recorded_at.getTime() &&
        sample.sample_id > latest.sample_id);
    const alerts = [];
    if (current) {
      const fences = (
        await db.query("SELECT * FROM device_geofences WHERE device_id=$1", [
          id,
        ])
      ).rows;
      for (const fence of fences) {
        const distance = distanceMeters(sample, fence);
        const uncertainty = sample.accuracy ?? 0;
        if (Math.abs(distance - fence.radius_m) <= uncertainty) continue;
        const inside = distance < fence.radius_m;
        if (fence.inside === inside) continue;
        await db.query("UPDATE device_geofences SET inside=$2 WHERE id=$1", [
          fence.id,
          inside,
        ]);
        if (fence.inside === null) continue;
        const alert = await one(
          db,
          "INSERT INTO device_alerts(id,device_id,fence_id,fence_name,event,recorded_at) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
          [
            randomUUID(),
            id,
            fence.id,
            fence.name,
            inside ? "entered" : "exited",
            sample.recorded_at,
          ],
        );
        alerts.push(alert);
        await db.query(
          `INSERT INTO device_push_outbox(alert_id,token_id) SELECT $1,t.id FROM device_push_tokens t WHERE owner_id=$2 AND EXISTS(SELECT 1 FROM refresh_tokens r WHERE r.family_id=t.session_id AND r.user_id=t.owner_id AND r.revoked_at IS NULL AND r.expires_at>NOW())`,
          [alert.id, device.owner_id],
        );
      }
    }
    return { owner: device.owner_id, sample, current, alerts };
  });
  if (result.current) {
    try {
      const room = getIO().to(SOCKET_ROOMS.user(result.owner));
      room.emit("device:position", result.sample);
      for (const alert of result.alerts) room.emit("device:alert", alert);
    } catch (error) {
      log("error", "device_socket_delivery_failed", errorFields(error));
    }
  }
  return {
    duplicate: !!result.duplicate,
    position: result.sample,
    alerts: result.alerts ?? [],
  };
}

export async function history(user, id, limit, before) {
  await owned(pool, user, id);
  return (
    await pool.query(
      "SELECT * FROM device_positions WHERE device_id=$1 AND ($3::timestamptz IS NULL OR recorded_at<$3) ORDER BY recorded_at DESC,sample_id DESC LIMIT $2",
      [id, limit, before ?? null],
    )
  ).rows;
}
export async function listFences(user, id) {
  await owned(pool, user, id);
  return (
    await pool.query(
      "SELECT * FROM device_geofences WHERE device_id=$1 ORDER BY name",
      [id],
    )
  ).rows;
}
export async function createFence(user, id, fence) {
  return transaction(async (db) => {
    await owned(db, user, id, true);
    const count = await one(
      db,
      "SELECT count(*)::int AS count FROM device_geofences WHERE device_id=$1",
      [id],
    );
    if (count.count >= 50)
      throw new AppError("Device geofence limit reached", 409);
    return one(
      db,
      "INSERT INTO device_geofences(id,device_id,name,latitude,longitude,radius_m) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
      [
        randomUUID(),
        id,
        fence.name,
        fence.latitude,
        fence.longitude,
        fence.radiusM,
      ],
    );
  });
}
export async function deleteFence(user, id, fenceId) {
  await owned(pool, user, id);
  const row = await one(
    pool,
    "DELETE FROM device_geofences WHERE id=$1 AND device_id=$2 RETURNING id",
    [fenceId, id],
  );
  if (!row) throw new AppError("Geofence unavailable", 404);
  return row;
}
export async function listAlerts(user, id) {
  await owned(pool, user, id);
  return (
    await pool.query(
      "SELECT * FROM device_alerts WHERE device_id=$1 ORDER BY created_at DESC LIMIT 100",
      [id],
    )
  ).rows;
}
export async function registerPush(user, session, token) {
  return transaction(async (db) => {
    // Keep pending deliveries for repeated registration by the same login session.
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
      token,
    ]);
    const existing = await one(
      db,
      "UPDATE device_push_tokens SET updated_at=NOW() WHERE token=$1 AND owner_id=$2 AND session_id=$3 RETURNING id",
      [token, user, session],
    );
    if (existing) return existing;
    // Rotate the installation ID when changing accounts or login sessions.
    await db.query("DELETE FROM device_push_tokens WHERE token=$1", [token]);
    return one(
      db,
      "INSERT INTO device_push_tokens(id,owner_id,session_id,token) VALUES($1,$2,$3,$4) RETURNING id",
      [randomUUID(), user, session, token],
    );
  });
}
export async function removePush(user, id) {
  await pool.query(
    "DELETE FROM device_push_tokens WHERE owner_id=$1 AND id=$2",
    [user, id],
  );
  return { id };
}

