import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { pool } from "../config/database.js";
import { log, errorFields } from "../utils/logger.js";

export async function deliverDeviceNotifications(sender) {
  // Claim work atomically, including jobs abandoned by a previous process.
  const { rows: jobs } = await pool.query(`WITH due AS (
        SELECT alert_id,token_id FROM device_push_outbox WHERE status='pending' AND next_attempt<=NOW() AND attempts<6
        ORDER BY next_attempt LIMIT 10 FOR UPDATE SKIP LOCKED
    ) UPDATE device_push_outbox o SET attempts=o.attempts+1,next_attempt=NOW()+interval '2 minutes' * power(2,o.attempts)
      FROM due WHERE o.alert_id=due.alert_id AND o.token_id=due.token_id RETURNING o.*`);
  await pool.query(
    "UPDATE device_push_outbox SET status='failed' WHERE status='pending' AND attempts>=6 AND next_attempt<=NOW()",
  );
  for (const job of jobs) {
    const key = [job.alert_id, job.token_id];
    const {
      rows: [target],
    } = await pool.query(
      `SELECT t.token,a.event,d.id AS device_id FROM device_push_tokens t
            JOIN device_alerts a ON a.id=$1 JOIN tracked_devices d ON d.id=a.device_id AND d.owner_id=t.owner_id
            JOIN users u ON u.id=t.owner_id AND u.is_active
            WHERE t.id=$2 AND EXISTS(SELECT 1 FROM refresh_tokens r WHERE r.family_id=t.session_id AND r.user_id=t.owner_id AND r.revoked_at IS NULL AND r.expires_at>NOW())`,
      key,
    );
    if (!target) {
      await pool.query(
        "UPDATE device_push_outbox SET status='skipped' WHERE alert_id=$1 AND token_id=$2",
        key,
      );
      continue;
    }
    try {
      await sender.send({
        token: target.token,
        notification: {
          title: "Geofence alert",
          body: "A tracked device crossed a geofence.",
        },
        data: {
          alertId: job.alert_id,
          deviceId: target.device_id,
          event: target.event,
        },
      });
      await pool.query(
        "UPDATE device_push_outbox SET status='sent' WHERE alert_id=$1 AND token_id=$2",
        key,
      );
    } catch (error) {
      if (
        [
          "messaging/registration-token-not-registered",
          "messaging/invalid-registration-token",
        ].includes(error.code)
      ) {
        await pool.query("DELETE FROM device_push_tokens WHERE id=$1", [
          job.token_id,
        ]);
      } else {
        log("error", "device_push_delivery_failed", errorFields(error));
      }
    }
  }
}

export function startDeviceNotificationJob() {
  if (process.env.FCM_ENABLED !== "true") return async () => {};
  async function deliver() {
    const app =
      getApps().find((a) => a.name === "device-notifications") ??
      initializeApp(
        { credential: applicationDefault() },
        "device-notifications",
      );
    await deliverDeviceNotifications(getMessaging(app));
  }
  let stopped = false,
    timer,
    pending;
  function tick() {
    pending = deliver()
      .catch((error) =>
        log("error", "device_push_worker_failed", errorFields(error)),
      )
      .finally(() => {
        if (!stopped) {
          timer = setTimeout(tick, 10000);
          timer.unref();
        }
      });
  }
  tick();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await pending;
  };
}
