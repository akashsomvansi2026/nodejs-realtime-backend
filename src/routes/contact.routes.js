import { Router } from "express";
import { z } from "zod";

import {
    registerRoute
} from "../utils/registerRoute.js";

import {
    contactDiscoveryLimiter
} from "../middlewares/rateLimit.middleware.js";

import * as controller
    from "../controllers/contact.controller.js";

import {

    addContactSchema,
    syncContactsSchema,
    updateContactSchema,
    contactIdSchema,
    blockUserSchema,
    blockedUserIdSchema

} from "../validators/contact.validator.js";

import {
    paginationSchema
} from "../validators/chat.validator.js";

const router = Router();

const common = {

    basePath: "/api/v1/contacts",

    tag: "Contacts",

    auth: true
};

// Swagger response schemas
const contactResponse = z.object({

    contactId: z.string().uuid(),

    userId: z.number().nullable(),

    name: z.string(),

    phone: z.string(),

    isRegistered: z.boolean(),

    canChat: z.boolean(),

    createdAt: z.string(),

    updatedAt: z.string()
});

const blockedUserResponse = z.object({

    userId: z.number(),

    name: z.string(),

    blockedAt: z.string()
});

const successResponse = z.object({

    success: z.boolean(),

    message: z.string()
});

const singleContactResponse =
    successResponse.extend({

        data: contactResponse

    });

const listResponse = (schema) =>
    successResponse.extend({

        data: z.array(schema),

        pagination: z.object({
            page: z.number(),
            limit: z.number()
        })

    });

// Add contact
registerRoute(router, {

    ...common,

    method: "post",

    path: "/",

    summary: "Add contact by mobile number",

    body: addContactSchema,

    middleware: [contactDiscoveryLimiter],

    response: singleContactResponse,

    handler: controller.addContact
});

// Get contact list
registerRoute(router, {

    ...common,

    method: "get",

    path: "/",

    summary: "Get personal contact list",

    query: paginationSchema,

    response: listResponse(contactResponse),

    handler: controller.getContacts
});

// Sync mobile contacts
registerRoute(router, {

    ...common,

    method: "post",

    path: "/sync",

    summary: "Sync mobile contacts",

    body: syncContactsSchema,

    middleware: [contactDiscoveryLimiter],

    response: successResponse.extend({

        data: z.array(contactResponse)

    }),

    handler: controller.syncContacts
});

// Get blocked users
registerRoute(router, {

    ...common,

    method: "get",

    path: "/blocked",

    summary: "Get blocked users",

    query: paginationSchema,

    response: listResponse(blockedUserResponse),

    handler: controller.getBlockedUsers
});

// Block user
registerRoute(router, {

    ...common,

    method: "post",

    path: "/block",

    summary: "Block a user",

    body: blockUserSchema,

    response: successResponse,

    handler: controller.blockUser
});

// Unblock user
registerRoute(router, {

    ...common,

    method: "delete",

    path: "/block/:userId",

    summary: "Unblock a user",

    params: blockedUserIdSchema,

    response: successResponse,

    handler: controller.unblockUser
});

// Rename contact
registerRoute(router, {

    ...common,

    method: "patch",

    path: "/:id",

    summary: "Update saved contact name",

    params: contactIdSchema,

    body: updateContactSchema,

    response: singleContactResponse,

    handler: controller.updateContact
});

// Delete contact
registerRoute(router, {

    ...common,

    method: "delete",

    path: "/:id",

    summary: "Remove contact",

    params: contactIdSchema,

    response: successResponse,

    handler: controller.deleteContact
});

export default router;