import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import express from "express";
import { configureProxy } from "../src/config/proxy.config.js";

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = randomBytes(64).toString("hex");
process.env.TRUST_PROXY_HOPS = "1";
const { default: app } = await import("../src/app.js");
const { pool } = await import("../src/config/database.js");

test("Render ingress ignores forged leftmost IPs and isolates limiter buckets", async t => {
    assert.equal(app.get("trust proxy"), 1);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(async () => { await new Promise(resolve => server.close(resolve)); await pool.end(); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const request = (path, ip, fake = "192.0.2.1", options = {}) => fetch(base + path, {
        ...options, headers: { "X-Forwarded-For": `${fake}, ${ip}`, "Content-Type": "application/json" }
    });
    for (let i = 0; i < 100; i++) {
        const res = await request("/api", "198.51.100.1", `192.0.2.${i + 1}`);
        assert.equal(res.status, 200);
        await res.json();
    }
    assert.equal((await request("/api", "198.51.100.1")).status, 429);
    assert.equal((await request("/api", "198.51.100.2")).status, 200);
    assert.equal((await request("/health/live", "198.51.100.1")).status, 200);
    const originalQuery = pool.query;
    try {
        pool.query = async () => ({ rows: [] });
        assert.equal((await request("/health/ready", "198.51.100.1")).status, 200);
        assert.equal((await request("/api/v1/health", "198.51.100.1")).status, 200);
        pool.query = async () => { throw new Error("simulated outage"); };
        assert.equal((await request("/health/ready", "198.51.100.1")).status, 503);
    } finally { pool.query = originalQuery; }
    for (let i = 0; i < 10; i++) {
        const res = await request("/api/v1/auth/login", "198.51.100.3", `192.0.2.${i + 1}`, { method: "POST", body: "{}" });
        assert.equal(res.status, 400);
        await res.json();
    }
    assert.equal((await request("/api/v1/auth/register", "198.51.100.3", "192.0.2.99", { method: "POST", body: "{}" })).status, 429);
    assert.equal((await request("/api/v1/auth/login", "198.51.100.4", "192.0.2.99", { method: "POST", body: "{}" })).status, 400);
});

test("direct development rejects forwarded identity and unsafe hop configuration", () => {
    const direct = express();
    process.env.TRUST_PROXY_HOPS = "0";
    configureProxy(direct);
    assert.equal(direct.get("trust proxy"), false);
    process.env.TRUST_PROXY_HOPS = "2";
    assert.throws(() => configureProxy(direct), /TRUST_PROXY_HOPS/);
});
