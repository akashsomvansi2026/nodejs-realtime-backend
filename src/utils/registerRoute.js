import { z } from "zod";

import {
    registry
} from "../config/swagger.config.js";

import {
    validate
} from "../middlewares/validate.middleware.js";

import {
    authenticate,
    authorize
} from "../middlewares/auth.middleware.js";

export const registerRoute = (router, config) => {

    const {
        method,
        basePath,
        path,
        tag,
        summary,
        body,
        params,
        query,
        response,
        auth = false,
        security,
        roles = [],
        middleware = [],
        status = 200,
        additionalResponses = {},
        handler
    } = config;

    const middlewares = [...middleware];

    const requiresAuth = auth || roles.length > 0;

    // Authentication
    if (requiresAuth) {
        middlewares.push(authenticate);
    }

    // Authorization
    if (roles.length > 0) {
        middlewares.push(authorize(...roles));
    }

    // Request validation
    if (params) {
        middlewares.push(validate(params, "params"));
    }

    if (query) {
        middlewares.push(validate(query, "query"));
    }

    if (body) {
        middlewares.push(validate(body, "body"));
    }

    // Register actual Express route
    router[method.toLowerCase()](
        path,
        ...middlewares,
        handler
    );

    // Convert Express path to OpenAPI path
    // /users/:id -> /users/{id}
    const swaggerPath = (
        basePath + (path === "/" ? "" : path)
    ).replace(
        /:([a-zA-Z0-9_]+)/g,
        "{$1}"
    ) || "/";

    const request = {};

    if (params) {
        request.params = params;
    }

    if (query) {
        request.query = query;
    }

    if (body) {

        request.body = {
            required: true,
            content: {
                "application/json": {
                    schema: body
                }
            }
        };
    }

    const responses = {

        [status]: {
            description: "Successful response"
        },

        500: {
            description: "Internal server error"
        },

        429: {
            description: "Too many requests"
        }
    };

    if (response) {

        responses[status].content = {
            "application/json": {
                schema: response
            }
        };
    }

    if (body || params || query) {
        responses[400] = {
            description: "Validation failed"
        };
    }

    if (requiresAuth) {
        responses[401] = {
            description: "Authentication required"
        };
    }

    if (roles.length > 0) {
        responses[403] = {
            description: "Access denied"
        };
    }

    // Automatically register Swagger documentation
    registry.registerPath({

        method: method.toLowerCase(),

        path: swaggerPath,

        tags: [tag],

        summary: summary || `${method.toUpperCase()} ${swaggerPath}`,

        security: security ?? (requiresAuth ? [{ bearerAuth: [] }] : []),

        request,

        responses: {
            ...responses,
            ...additionalResponses
        }

    });
};