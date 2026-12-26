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

import {

    MESSAGE_TYPES

} from "../constants/location.constants.js";


const router = Router();

const BASE_PATH = "/api/v1/chat";


// ============================================
// MESSAGE TYPE RESPONSE
// ============================================

const messageTypeResponse = z.enum(

    Object.values(MESSAGE_TYPES)

);


// ============================================
// PAGINATION RESPONSE
// ============================================

const paginationResponse = z.object({

    page: z.number().int(),

    limit: z.number().int()

});


// ============================================
// STATIC LOCATION RESPONSE
// ============================================

const locationResponse = z.object({

    latitude: z.number(),

    longitude: z.number(),

    accuracy: z.number().nullable()

});


// ============================================
// CONVERSATION RESPONSE
// ============================================

const conversationResponse = z.object({

    id: z.string().uuid(),

    created_at: z.string(),

    receiver_id: z.number().int(),

    receiver_name: z.string(),

    last_message: z.string().nullable(),


    // New field

    last_message_type:

        messageTypeResponse.nullable(),


    last_message_at:

        z.string().nullable(),

    last_message_id:

        z.string().uuid().nullable(),

    last_message_sequence:

        z.string().nullable(),

    unreadCount:

        z.number().int().nonnegative(),

    revision:

        z.string()

});


// ============================================
// MESSAGE RESPONSE
// ============================================

const messageResponse = z.object({

    id: z.string().uuid(),

    conversationId: z.string().uuid(),

    senderId: z.number().int(),

    receiverId: z.number().int(),

    clientMessageId: z.string().uuid(),

    message: z.string(),


    // New message type field

    messageType: messageTypeResponse,


    createdAt: z.string(),

    sequence: z.string(),

    deliveredAt: z.string().nullable(),

    readAt: z.string().nullable(),

    status: z.enum([

        "SENT",

        "DELIVERED",

        "READ"

    ]),


    // Static location information

    location:

        locationResponse.nullable(),


    // Live location session reference

    liveLocationSessionId:

        z.string().uuid().nullable()

});


// ============================================
// DISABLE PRIVATE CHAT RESPONSE CACHING
// ============================================

const noStore = (req, res, next) => {

    res.set(

        "Cache-Control",

        "no-store"

    );

    next();
};


// ============================================
// COMMON CHAT ROUTE REGISTRATION
// ============================================

const registerChatRoute = (config) => {

    registerRoute(router, {

        basePath: BASE_PATH,

        tag: "Chat",

        auth: true,

        middleware: [noStore],

        ...config

    });
};


// ============================================
// 1. GET TOTAL UNREAD MESSAGE COUNT
// ============================================

registerChatRoute({

    method: "get",

    path: "/conversations/unread-count",

    summary: "Get total unread incoming messages",

    response: z.object({

        success: z.boolean(),

        message: z.string(),

        data: z.object({

            unreadCount:

                z.number().int().nonnegative()

        })

    }),

    handler: chatController.getUnreadCount

});


// ============================================
// 2. GET USER CONVERSATIONS
// ============================================

registerChatRoute({

    method: "get",

    path: "/conversations",

    summary: "Get user conversations",

    query: paginationSchema,

    response: z.object({

        success: z.boolean(),

        message: z.string(),

        data: z.array(

            conversationResponse

        ),

        pagination:

            paginationResponse

    }),

    handler: chatController.getConversations

});


// ============================================
// 3. GET CONVERSATION MESSAGE HISTORY
// ============================================

registerChatRoute({

    method: "get",

    path: "/conversations/:conversationId/messages",

    summary:

        "Get text, current location and live location messages",

    params: conversationIdSchema,

    query: paginationSchema,

    response: z.object({

        success: z.boolean(),

        message: z.string(),

        data: z.array(

            messageResponse

        ),

        pagination:

            paginationResponse

    }),

    handler: chatController.getMessages

});


// ============================================
// 4. MARK CONVERSATION MESSAGES AS READ
// ============================================

registerChatRoute({

    method: "post",

    path: "/conversations/:conversationId/read",

    summary:

        "Read incoming messages through the specified incoming message",

    params: conversationIdSchema,

    body: readBodySchema,

    response: z.object({

        success: z.boolean(),

        message: z.string(),

        data: z.object({

            message:

                messageResponse,

            conversation:

                conversationResponse

        })

    }),

    handler: chatController.readConversation

});


export default router;