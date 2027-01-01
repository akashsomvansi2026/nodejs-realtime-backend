import { z } from "zod";

import {
    extendZodWithOpenApi,
    OpenAPIRegistry,
    OpenApiGeneratorV3
} from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.registerComponent(
    "securitySchemes",
    "bearerAuth",
    {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT"
    }
);

registry.registerComponent("securitySchemes", "deviceBearer", {
    type: "http", scheme: "bearer", description: "Scoped credential returned by device pairing"
});

export const generateSwagger = () => {

    const generator = new OpenApiGeneratorV3(
        registry.definitions
    );

    return generator.generateDocument({

        openapi: "3.0.3",

        info: {
            title: "Kinora Family Safety Network API",
            version: "1.0.0",
            description:
                "Automatically generated API documentation"
        },

        servers: [
            {
                url: "/",
                description: "Current server"
            }
        ]
    });
};