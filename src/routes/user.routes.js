import { Router } from "express";

import * as controller
    from "../controllers/user.controller.js";

import {
    registerRoute
} from "../utils/registerRoute.js";

import {
    createUserSchema,
    updateUserSchema,
    userIdSchema,
    updateUserStatusSchema
} from "../validators/user.validator.js";


const router = Router();

const basePath = "/api/v1/users";

const common = {
    basePath,
    tag: "Users",
    auth: true,
    roles: ["admin"]
};
// Activate or deactivate user
registerRoute(router, {

    ...common,

    method: "patch",

    path: "/:id/status",

    summary: "Activate or deactivate user account",

    params: userIdSchema,

    body: updateUserStatusSchema,

    additionalResponses: {

        404: {
            description: "User not found"
        }
    },

    handler: controller.updateUserStatus
});
// Create user
registerRoute(router, {

    ...common,

    method: "post",
    path: "/",
    summary: "Create user",

    body: createUserSchema,

    status: 201,

    handler: controller.createUser
});

// Get all users
registerRoute(router, {

    ...common,

    method: "get",
    path: "/",
    summary: "Get all users",

    handler: controller.getAllUsers
});

// Get user by ID
registerRoute(router, {

    ...common,

    method: "get",
    path: "/:id",
    summary: "Get user by ID",

    params: userIdSchema,

    handler: controller.getUserById
});

// Update user
registerRoute(router, {

    ...common,

    method: "put",
    path: "/:id",
    summary: "Update user",

    params: userIdSchema,

    body: updateUserSchema,

    handler: controller.updateUser
});

// Delete user
registerRoute(router, {

    ...common,

    method: "delete",
    path: "/:id",
    summary: "Delete user",

    params: userIdSchema,

    handler: controller.deleteUser
});

export default router;