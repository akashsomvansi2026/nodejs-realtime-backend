import { Router } from "express";

import { z } from "zod";

import {
    registerRoute
} from "../utils/registerRoute.js";

import * as chatController
    from "../controllers/chat.controller.js";

import {
    conversationIdSchema,
    paginationSchema,
    readBodySchema
} from "../validators/chat.validator.js";

const router = Router();

const paginationResponse = z.object({

    page: z.number(),

    limit: z.number()

});

const conversationResponse = z.object({

    id: z.string().uuid(),

    created_at: z.string(),

    receiver_id: z.number(),

    receiver_name: z.string(),

    last_message: z.string().nullable(),

    last_message_at: z.string().nullable(),
    last_message_id: z.string().uuid().nullable(),
    last_message_sequence: z.string().nullable(),
    unreadCount: z.number().int().nonnegative(),
    revision: z.string()

});

const messageResponse = z.object({

    id: z.string().uuid(),

    conversationId: z.string().uuid(),

    senderId: z.number(),

    receiverId: z.number(),

    clientMessageId: z.string().uuid(),

    message: z.string(),

    createdAt: z.string(),
    sequence: z.string(),
    deliveredAt: z.string().nullable(),
    readAt: z.string().nullable(),
    status: z.enum(["SENT", "DELIVERED", "READ"])

});

registerRoute(router, {
    method: "get",
    basePath: "/api/v1/chat",
    path: "/conversations/unread-count",
    tag: "Chat",
    summary: "Get total unread incoming messages",
    auth: true,
    response: z.object({
        success: z.boolean(),
        message: z.string(),
        data: z.object({ unreadCount: z.number().int().nonnegative() })
    }),
    handler: chatController.getUnreadCount
});

registerRoute(router, {

    method: "get",

    basePath: "/api/v1/chat",

    path: "/conversations",

    tag: "Chat",

    summary: "Get user conversations",

    auth: true,

    query: paginationSchema,

    response: z.object({

        success: z.boolean(),

        message: z.string(),

        data: z.array(conversationResponse),

        pagination: paginationResponse

    }),

    handler: chatController.getConversations
});

registerRoute(router, {

    method: "get",

    basePath: "/api/v1/chat",

    path: "/conversations/:conversationId/messages",

    tag: "Chat",

    summary: "Get conversation messages",

    auth: true,

    params: conversationIdSchema,

    query: paginationSchema,

    response: z.object({

        success: z.boolean(),

        message: z.string(),

        data: z.array(messageResponse),

        pagination: paginationResponse

    }),

    handler: chatController.getMessages
});

registerRoute(router, {
    method: "post",
    basePath: "/api/v1/chat",
    path: "/conversations/:conversationId/read",
    tag: "Chat",
    summary: "Read incoming messages through the specified incoming message",
    auth: true,
    params: conversationIdSchema,
    body: readBodySchema,
    response: z.object({
        success: z.boolean(),
        message: z.string(),
        data: z.object({ message: messageResponse, conversation: conversationResponse })
    }),
    handler: chatController.readConversation
});

export default router;
