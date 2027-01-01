import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";

test(
  "family REST authorization, invitation lifecycle and migration compatibility",
  {
    skip:
      !process.env.FAMILY_TEST_DATABASE_URL &&
      "Set FAMILY_TEST_DATABASE_URL to a disposable *_test database",
    timeout: 120000,
  },
  async (t) => {
    process.env.NODE_ENV = "test";
    process.env.TEST_DATABASE_URL = process.env.FAMILY_TEST_DATABASE_URL;
    process.env.JWT_ACCESS_SECRET = randomBytes(64).toString("hex");
    process.env.ADMIN_SEED_ENABLED = "false";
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
    const createUser = async (n) => {
      const {
        rows: [user],
      } = await pool.query(
        "INSERT INTO users(name,email) VALUES($1,$2) RETURNING id",
        ["Test " + n, n + "@example.test"],
      );
      const sid = randomUUID();
      await pool.query(
        "INSERT INTO refresh_tokens(id,user_id,token_hash,family_id,expires_at) VALUES($1,$2,$3,$4,now()+interval '1 hour')",
        [randomUUID(), user.id, randomBytes(32).toString("hex"), sid],
      );
      return { ...user, token: generateAccessToken(user.id, sid) };
    };
    const [owner, member, outsider] = await Promise.all(
      [1, 2, 3].map(createUser),
    );
    const { default: app } = await import("../src/app.js");
    const server = createServer(app);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const root = "http://127.0.0.1:" + server.address().port;
    const call = async (user, path, method = "GET", body, status = 200) => {
      const response = await fetch(root + "/api/v1/families" + path, {
        method,
        headers: {
          Authorization: "Bearer " + user.token,
          "Content-Type": "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const payload = await response.json();
      assert.equal(response.status, status, JSON.stringify(payload));
      return payload.data;
    };
    const family = await call(owner, "", "POST", { name: "Test family" });
    const path = "/" + family.id;
    await call(outsider, path, "GET", undefined, 403);
    await call(outsider, path, "PUT", { name: "Hijacked" }, 403);
    const invitation = await call(owner, path + "/invitations", "POST", {
      hours: 24,
    });
    assert.equal(invitation.token.length, 43);
    assert.equal(
      (await call(owner, path + "/invitations"))[0].token,
      undefined,
    );
    await call(member, "/invitations/respond", "POST", {
      token: invitation.token,
      accept: true,
      relationship: "Brother",
    });
    await call(
      outsider,
      "/invitations/respond",
      "POST",
      { token: invitation.token, accept: true },
      409,
    );
    assert.equal((await call(member, path)).members.length, 2);
    await call(member, path + "/invitations", "GET", undefined, 403);
    const expired = await call(owner, path + "/invitations", "POST", {
      hours: 1,
    });
    await pool.query(
      "UPDATE family_invitations SET expires_at=now()-interval '1 second' WHERE id=$1",
      [expired.id],
    );
    await call(
      outsider,
      "/invitations/respond",
      "POST",
      { token: expired.token, accept: true },
      409,
    );
    const revoked = await call(owner, path + "/invitations", "POST", {
      hours: 1,
    });
    await call(owner, path + "/invitations/" + revoked.id, "DELETE");
    await call(
      outsider,
      "/invitations/respond",
      "POST",
      { token: revoked.token, accept: true },
      409,
    );
    const declined = await call(owner, path + "/invitations", "POST", {
      hours: 1,
    });
    await call(outsider, "/invitations/respond", "POST", {
      token: declined.token,
      accept: false,
    });
    await call(outsider, path, "GET", undefined, 403);
    await call(owner, path + "/members/" + owner.id, "DELETE", undefined, 409);
    await call(owner, path + "/ownership/" + member.id, "POST");
    await call(member, path + "/members/" + owner.id, "DELETE");
    await call(owner, path, "GET", undefined, 403);
    assert.equal((await call(member, ""))[0].role, "OWNER");
    await call(member, path + "/members/" + member.id, "DELETE");
    assert.equal((await call(member, "")).length, 0);
    const swagger = await fetch(root + "/swagger.json");
    assert.equal(swagger.status, 200);
    assert.ok((await swagger.json()).paths["/api/v1/families"]);
  },
);
