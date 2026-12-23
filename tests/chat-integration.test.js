import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { io as connect } from "socket.io-client";

const testUrl = process.env.TEST_DATABASE_URL;

test("chat receipts with real PostgreSQL, REST and authenticated sockets", {
    skip: !testUrl && "Set TEST_DATABASE_URL to an empty disposable *_test database",
    timeout: 120000
}, async t => {
    const url = new URL(testUrl);
    assert.match(decodeURIComponent(url.pathname), /^\/[a-zA-Z0-9_]+_test$/);
    process.env.DATABASE_URL = testUrl;
    process.env.JWT_ACCESS_SECRET = randomBytes(64).toString("hex");
    process.env.ADMIN_SEED_ENABLED = "false";

    const { pool } = await import("../src/config/database.js");
    t.after(() => pool.end());
    const { rows: [database] } = await pool.query("SELECT current_database() AS name, to_regclass('public.users') AS users");
    assert.match(database.name, /_test$/);
    assert.equal(database.users, null, "Use a fresh disposable test database");

    const { createUsersTable } = await import("../src/database/tables/user.table.js");
    const { authMigration } = await import("../src/database/migrations/001_auth.js");
    const { chatMigration } = await import("../src/database/migrations/002_chat.js");
    const { contactsMigration } = await import("../src/database/migrations/003_contacts.js");
    const { initializeDatabase } = await import("../src/database/initialize.js");
    const { generateAccessToken } = await import("../src/utils/token.js");
    const service = await import("../src/services/chat.service.js");
    const contacts = await import("../src/services/contact.service.js");

    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await createUsersTable(client);
        await client.query("CREATE TABLE public.schema_migrations (version varchar(100) PRIMARY KEY, applied_at timestamptz DEFAULT now())");
        for (const migration of [authMigration, chatMigration, contactsMigration]) {
            await migration.up(client);
            await client.query("INSERT INTO public.schema_migrations(version) VALUES ($1)", [migration.version]);
        }
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }

    const createUser = async (number) => {
        const { rows: [user] } = await pool.query(
            "INSERT INTO public.users(name,email,phone) VALUES ($1,$2,$3) RETURNING id,phone",
            [`User ${number}`, `user${number}@example.test`, `+1202555010${number}`]);
        const family = randomUUID();
        await pool.query(
            "INSERT INTO public.refresh_tokens(id,user_id,token_hash,family_id,expires_at) VALUES ($1,$2,$3,$4,now()+interval '1 hour')",
            [randomUUID(), user.id, randomBytes(32).toString("hex"), family]);
        return { ...user, token: generateAccessToken(user.id, family) };
    };
    const [alice, bob, outsider, historicalPeer] = await Promise.all([1, 2, 3, 4].map(createUser));

    const oldConversation = randomUUID();
    const oldMessage = randomUUID();
    await pool.query("INSERT INTO public.conversations(id,user_one_id,user_two_id) VALUES ($1,$2,$3)",
        [oldConversation, Math.min(outsider.id, historicalPeer.id), Math.max(outsider.id, historicalPeer.id)]);
    await pool.query("INSERT INTO public.messages(id,conversation_id,sender_id,client_message_id,message) VALUES ($1,$2,$3,$4,$5)",
        [oldMessage, oldConversation, outsider.id, randomUUID(), "Historical"]);

    await initializeDatabase();
    await initializeDatabase();
    const history = await service.getMessages(historicalPeer.id, oldConversation, 1, 20);
    assert.equal(history[0].id, oldMessage);
    assert.equal(history[0].message, "Historical");
    assert.equal(history[0].deliveredAt, null);
    assert.equal(history[0].readAt, null);
    assert.equal((await service.getUnreadCount(historicalPeer.id)).unreadCount, 1);

    const { default: app } = await import("../src/app.js");
    const { initializeSocket } = await import("../src/sockets/index.js");
    const server = createServer(app);
    const io = initializeSocket(server);
    const sockets = [];
    t.after(async () => {
        for (const socket of sockets) socket.disconnect();
        await new Promise(resolve => io.close(resolve));
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;
    const request = (user, path, body) => fetch(origin + "/api/v1/chat/conversations" + path, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined
    });
    const open = async user => {
        const socket = connect(origin, { auth: { token: user.token }, transports: ["websocket"], reconnection: false });
        sockets.push(socket);
        await new Promise((resolve, reject) => {
            socket.once("connection:success", resolve);
            socket.once("connect_error", reject);
        });
        return socket;
    };
    const ack = (socket, event, payload) => socket.timeout(5000).emitWithAck(event, payload);
    const unread = async user => (await (await request(user, "/unread-count")).json()).data.unreadCount;

    await t.test("contact authorization, offline first message and retry", async () => {
        await assert.rejects(service.sendMessage(alice.id, bob.id, "No contact", randomUUID()), { statusCode: 403 });
        await contacts.addContact(alice.id, { name: "Bob", phone: bob.phone });
        const a = await open(alice);
        const payload = { receiverId: bob.id, clientMessageId: randomUUID(), message: "First" };
        const [first, simultaneousRetry] = await Promise.all([
            ack(a, "message:send", payload),
            ack(a, "message:send", payload)
        ]);
        assert.equal(simultaneousRetry.success, true);
        assert.equal(simultaneousRetry.data.id, first.data.id);
        assert.equal(first.success, true);
        const saved = first.data;
        assert.equal(saved.status, "SENT");
        assert.equal(saved.deliveredAt, null);
        assert.equal(await unread(bob), 1);
        assert.equal(await unread(alice), 0);
        const duplicate = await ack(a, "message:send", payload);
        assert.equal(duplicate.data.id, saved.id);
        assert.equal((await ack(a, "message:send", { ...payload, message: "Conflict" })).success, false);
        assert.equal((await ack(a, "message:send", { ...payload, receiverId: outsider.id })).success, false);
        assert.equal(await unread(bob), 1);

        const list = await (await request(bob, "")).json();
        assert.equal(list.data.length, 1);
        assert.equal(list.data[0].unreadCount, 1);
        assert.equal(list.data[0].last_message_id, saved.id);
        assert.equal((await service.getMessages(bob.id, saved.conversationId, 1, 20)).length, 1);
        const historyPath = `/${saved.conversationId}/messages`;
        assert.equal((await request(outsider, historyPath)).status, 404);
        assert.equal((await request(outsider, `/${saved.conversationId}/read`, { messageId: saved.id })).status, 404);

        const b = await open(bob);
        const b2 = await open(bob);
        const receipt = { conversationId: saved.conversationId, messageId: saved.id };
        assert.equal((await ack(a, "message:delivered", receipt)).success, false);

        const senderStatus = once(a, "message:status");
        const secondDeviceStatus = once(b2, "message:status");
        const delivered = await ack(b, "message:delivered", receipt);
        assert.equal(delivered.data.message.status, "DELIVERED");
        assert.equal((await senderStatus)[0].status, "DELIVERED");
        assert.equal((await secondDeviceStatus)[0].status, "DELIVERED");
        const duplicateDelivery = await ack(b2, "message:delivered", receipt);
        assert.equal(duplicateDelivery.data.message.deliveredAt, delivered.data.message.deliveredAt);
        assert.equal(await unread(bob), 1);

        const reverse = await ack(b, "message:send", {
            receiverId: alice.id, clientMessageId: randomUUID(), message: "Reverse"
        });
        assert.equal(reverse.data.conversationId, saved.conversationId);
        assert.equal(await unread(alice), 1);
        const read = await ack(b, "message:read", receipt);
        assert.equal(read.data.message.status, "READ");
        assert.equal(await unread(bob), 0);
        assert.equal((await ack(b2, "message:read", receipt)).data.message.readAt, read.data.message.readAt);
        assert.equal((await ack(b2, "message:delivered", receipt)).data.message.status, "READ");

        const boundary = (await ack(a, "message:send", {
            receiverId: bob.id, clientMessageId: randomUUID(), message: "Boundary"
        })).data;
        const boundaryReceipt = { conversationId: saved.conversationId, messageId: boundary.id };
        const [newer, readResponse] = await Promise.all([
            ack(a, "message:send", { receiverId: bob.id, clientMessageId: randomUUID(), message: "Newer" }),
            request(bob, `/${saved.conversationId}/read`, { messageId: boundary.id })
        ]);
        assert.equal(readResponse.status, 200);
        assert.equal(await unread(bob), 1);
        const current = await (await request(bob, historyPath)).json();
        assert.equal(current.data.find(message => message.id === newer.data.id).status, "SENT");
        const boundedRead = current.data.find(message => message.id === boundary.id);
        assert.equal(boundedRead.status, "READ");
        assert.ok(boundedRead.deliveredAt);
        assert.equal((await ack(b2, "conversation:read", boundaryReceipt)).data.conversation.unreadCount, 1);

        await contacts.blockUser(bob.id, alice.id);
        assert.equal((await ack(a, "message:send", { receiverId: bob.id, clientMessageId: randomUUID(), message: "Blocked" })).success, false);
        await contacts.unblockUser(bob.id, alice.id);

        b.disconnect();
        b2.disconnect();
        const offline = (await ack(a, "message:send", {
            receiverId: bob.id, clientMessageId: randomUUID(), message: "Offline again"
        })).data;
        assert.equal(offline.status, "SENT");
        const reconnected = await open(bob);
        assert.equal(await unread(bob), 2);
        const recovered = await (await request(bob, historyPath)).json();
        assert.equal(recovered.data[0].id, offline.id);
        const final = await ack(reconnected, "conversation:read", { conversationId: saved.conversationId, messageId: offline.id });
        assert.equal(final.data.conversation.unreadCount, 0);
        assert.equal(await unread(alice), 1);
    });
});
