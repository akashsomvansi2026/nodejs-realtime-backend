import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

process.env.JWT_ACCESS_SECRET = randomBytes(64).toString("hex");
process.env.ADMIN_SEED_ENABLED = "false";

test("receipt validators reject malformed IDs and spoofed identity", async () => {
    const { receiptSchema, readBodySchema } = await import("../src/validators/chat.validator.js");
    const payload = { conversationId: randomUUID(), messageId: randomUUID() };
    assert.equal(receiptSchema.safeParse(payload).success, true);
    assert.equal(receiptSchema.safeParse({ ...payload, senderId: 1 }).success, false);
    assert.equal(receiptSchema.safeParse({ ...payload, messageId: "invalid" }).success, false);
    assert.equal(readBodySchema.safeParse({ messageId: payload.messageId }).success, true);
    assert.equal(readBodySchema.safeParse({ messageId: payload.messageId, receiverId: 2 }).success, false);
});

test("Swagger exposes existing history and receipt endpoints", async () => {
    await import("../src/app.js");
    const { generateSwagger } = await import("../src/config/swagger.config.js");
    const { paths } = generateSwagger();
    const base = "/api/v1/chat/conversations";
    for (const [path, method] of [
        [base, "get"],
        [base + "/unread-count", "get"],
        [base + "/{conversationId}/messages", "get"],
        [base + "/{conversationId}/read", "post"]
    ]) {
        assert.deepEqual(paths[path][method].security, [{ bearerAuth: [] }]);
    }
});

test("committed message and receipt events use only the participant private rooms", async () => {
    const { emitMessage, emitReceipts, emitConversationUpdates } = await import("../src/sockets/emitters/chat.emitter.js");
    const events = [];
    const room = (...rooms) => ({
        to: next => room(...rooms, next),
        emit: (event, payload) => events.push({ rooms, event, payload })
    });
    const io = { to: target => room(target) };
    const message = { id: randomUUID(), conversationId: randomUUID(), senderId: 1, receiverId: 2, status: "SENT" };
    const snapshots = [
        { userId: 1, conversation: { id: message.conversationId, unreadCount: 0, revision: "1" } },
        { userId: 2, conversation: { id: message.conversationId, unreadCount: 1, revision: "1" } }
    ];
    emitMessage(io, message);
    emitConversationUpdates(io, snapshots);
    assert.deepEqual(events[0], { rooms: ["user:2"], event: "message:receive", payload: message });
    assert.deepEqual(events[1], { rooms: ["user:1"], event: "message:status", payload: message });
    assert.equal(events.find(event => event.event === "conversation:unread" && event.rooms[0] === "user:2").payload.unreadCount, 1);
    events.length = 0;
    emitReceipts(io, { changedMessages: [], snapshots });
    assert.equal(events.length, 0);
    const readMessage = { ...message, status: "READ" };
    emitReceipts(io, { changedMessages: [readMessage], snapshots });
    assert.deepEqual(events[0], { rooms: ["user:1", "user:2"], event: "message:status", payload: readMessage });
});

test("socket rate limiting returns a structured rejection", async () => {
    const { registerSocketRateLimit } = await import("../src/sockets/middlewares/socket.rateLimit.js");
    let middleware;
    registerSocketRateLimit({ use: handler => { middleware = handler; } });
    for (let index = 0; index < 30; index++) {
        middleware(["message:delivered", {}], error => assert.equal(error, undefined));
    }
    let acknowledgement;
    middleware(["message:delivered", {}, response => { acknowledgement = response; }], error => assert.ok(error));
    assert.equal(acknowledgement.success, false);
    assert.equal(acknowledgement.code, "RATE_LIMITED");
});
