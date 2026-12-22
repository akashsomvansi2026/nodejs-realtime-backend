import { Router } from "express";

import * as controller
    from "../controllers/auth.controller.js";

import {
    registerRoute
} from "../utils/registerRoute.js";

import {
    authLimiter
} from "../middlewares/rateLimit.middleware.js";

import {
    registerSchema,
    loginSchema,
    refreshSchema,
    logoutSchema
} from "../validators/auth.validator.js";

const router = Router();

const basePath = "/api/v1/auth";

// Registration
registerRoute(router, {

    method: "post",
    basePath,
    path: "/register",
    tag: "Authentication",
    summary: "Register new user",

    body: registerSchema,

    middleware: [authLimiter],

    status: 201,

    handler: controller.register
});

// Login
registerRoute(router, {

    method: "post",
    basePath,
    path: "/login",
    tag: "Authentication",
    summary: "Login user",

    body: loginSchema,

    middleware: [authLimiter],

    handler: controller.login
});

// Refresh token
registerRoute(router, {

    method: "post",
    basePath,
    path: "/refresh",
    tag: "Authentication",
    summary: "Refresh access token",

    body: refreshSchema,

    handler: controller.refresh
});

// Logout
registerRoute(router, {

    method: "post",
    basePath,
    path: "/logout",
    tag: "Authentication",
    summary: "Logout user",

    body: logoutSchema,

    handler: controller.logout
});

// Profile
registerRoute(router, {

    method: "get",
    basePath,
    path: "/me",
    tag: "Authentication",
    summary: "Get current user profile",

    auth: true,

    handler: controller.getProfile
});

export default router;