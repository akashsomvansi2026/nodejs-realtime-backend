import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { io as connect } from "socket.io-client";

process.env.NODE_ENV = "test";
if (process.env.DEVICE_TEST_DATABASE_URL)
  process.env.TEST_DATABASE_URL = process.env.DEVICE_TEST_DATABASE_URL;
process.env.JWT_ACCESS_SECRET = randomBytes(64).toString("hex");
process.env.ADMIN_SEED_ENABLED = "false";

test("geofence distance uses metres and handles the antimeridian", async () => {
  const { distanceMeters } = await import("../src/services/device.service.js");
  assert.equal(
    distanceMeters(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0 },
    ),
    0,
  );
  assert.ok(
    Math.abs(
      distanceMeters(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 0.001 },
      ) - 111.2,
    ) < 1,
  );
  assert.ok(
    distanceMeters(
      { latitude: 0, longitude: 179.999 },
      { latitude: 0, longitude: -179.999 },
    ) < 230,
  );
});

test(
  "device registration, pairing, tracking, geofence alerts, realtime, push and revocation",
  {
    skip:
      !process.env.DEVICE_TEST_DATABASE_URL &&
      "Set DEVICE_TEST_DATABASE_URL to a fresh disposable *_test database",
    timeout: 120000,
  },
  async (t) => {
    // The pure distance test imported the service earlier, so set URL before this file is launched.
    const { pool } = await import("../src/config/database.js");
    t.after(() => pool.end());
    const {
      rows: [db],
    } = await pool.query(
      "SELECT current_database() AS name,to_regclass('public.users') AS users",
    );
    assert.match(db.name, /_test$/);
    assert.equal(db.users, null);
    const { initializeDatabase } =
      await import("../src/database/initialize.js");
    await initializeDatabase();
    await initializeDatabase();
    const { generateAccessToken } = await import("../src/utils/token.js");
    const { default: app } = await import("../src/app.js");
    const { initializeSocket } = await import("../src/sockets/index.js");
    const { createServer } = await import("node:http");
    async function createUser(n) {
      const {
        rows: [u],
      } = await pool.query(
        "INSERT INTO users(name,email) VALUES($1,$2) RETURNING id",
        [n, `${n}@example.test`],
      );
      const family = randomUUID();
      await pool.query(
        "INSERT INTO refresh_tokens(id,user_id,token_hash,family_id,expires_at) VALUES($1,$2,$3,$4,NOW()+interval '1 hour')",
        [randomUUID(), u.id, randomBytes(32).toString("hex"), family],
      );
      return generateAccessToken(u.id, family);
    }
    const owner = await createUser("owner"),
      outsider = await createUser("outsider");
    const server = createServer(app),
      io = initializeSocket(server);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;
    const socket = connect(origin, {
      auth: { token: owner },
      transports: ["websocket"],
    });
    t.after(async () => {
      socket.disconnect();
      await new Promise((resolve) => io.close(resolve));
    });
    await once(socket, "connection:success");
    async function request(
      path,
      method = "GET",
      body,
      token = owner,
      status = 200,
    ) {
      const response = await fetch(origin + "/api/v1/devices" + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const payload = await response.json();
      assert.equal(response.status, status, JSON.stringify(payload));
      return payload.data;
    }
    const device = await request("", "POST", { name: "Tracker" }, owner, 201);
    const path = `/${device.id}`;
    assert.equal((await request("", "GET", undefined, outsider)).length, 0);
    await request(path + "/positions", "GET", undefined, outsider, 404);
    await request(path + "/pairing", "POST", undefined, outsider, 404);
    const { code } = await request(path + "/pairing", "POST");
    assert.match(code, /^[0-9]{8}$/);
    const redeem = () =>
      fetch(origin + "/api/v1/devices/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
    const responses = await Promise.all([redeem(), redeem()]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
    const paired = (await responses.find((r) => r.ok).json()).data;
    await request("/pair", "POST", { code }, null, 400);
    const fence = await request(
      path + "/geofences",
      "POST",
      { name: "Home", latitude: 0, longitude: 0, radiusM: 100 },
      owner,
      201,
    );
    await request("/push-tokens", "POST", {
      token: "test-fcm-token-for-device-notifications",
    });
    const sample = (latitude, offset = 0) => ({
      sampleId: randomUUID(),
      latitude,
      longitude: 0,
      accuracy: 1,
      recordedAt: new Date(Date.now() + offset).toISOString(),
    });
    const first = sample(0);
    const broadcast = once(socket, "device:position");
    assert.equal(
      (await request(path + "/positions", "POST", first, paired.credential))
        .alerts.length,
      0,
    );
    assert.equal((await broadcast)[0].device_id, device.id);
    assert.equal(
      (await request(path + "/positions", "POST", first, paired.credential))
        .duplicate,
      true,
    );
    const exit = sample(0.01, 1000);
    const alertEvent = once(socket, "device:alert");
    assert.equal(
      (await request(path + "/positions", "POST", exit, paired.credential))
        .alerts[0].event,
      "exited",
    );
    assert.equal((await alertEvent)[0].fence_id, fence.id);
    const enter = sample(0, 2000);
    assert.equal(
      (await request(path + "/positions", "POST", enter, paired.credential))
        .alerts[0].event,
      "entered",
    );
    assert.equal(
      (
        await request(
          path + "/positions",
          "POST",
          sample(0.01, -1000),
          paired.credential,
        )
      ).alerts.length,
      0,
    );
    assert.equal((await request(path + "/positions")).length, 4);
    assert.equal((await request(path + "/alerts")).length, 2);
    const { deliverDeviceNotifications } =
      await import("../src/jobs/deviceNotification.job.js");
    const sent = [];
    await deliverDeviceNotifications({
      send: async (message) => sent.push(message),
    });
    assert.equal(sent.length, 2);
    assert.ok(sent.every((message) => message.data.deviceId === device.id));
    await deliverDeviceNotifications({
      send: async () => assert.fail("Duplicate push"),
    });
    await request(path + "/revoke", "POST");
    await request(
      path + "/positions",
      "POST",
      sample(0),
      paired.credential,
      401,
    );
  },
);

