import { Router } from "express";

import { z } from "zod";

import {

    registerRoute

} from "../utils/registerRoute.js";

import * as locationController
    from "../controllers/location.controller.js";

import {

    shareCurrentLocationSchema,

    startLiveLocationSchema,

    locationUpdateBodySchema,

    locationSessionIdSchema

} from "../validators/location.validator.js";

import {

    paginationSchema

} from "../validators/chat.validator.js";

import {

    MESSAGE_TYPES,

    LOCATION_STATUS

} from "../constants/location.constants.js";


const router = Router();

const BASE_PATH = "/api/v1/locations";


// ===========================================
// GPS POSITION RESPONSE SCHEMA
// ===========================================

const positionResponse = z.object({

    latitude: z.number(),

    longitude: z.number(),

    accuracy: z.number().nullable(),

    speed: z.number().nullable(),

    heading: z.number().nullable(),

    recordedAt: z.string()

});


// ===========================================
// CURRENT LOCATION RESPONSE SCHEMA
// ===========================================

const currentLocationResponse = z.object({

    latitude: z.number(),

    longitude: z.number(),

    accuracy: z.number().nullable()

});


// ===========================================
// LIVE LOCATION SESSION RESPONSE
// ===========================================

const sessionResponse = z.object({

    id: z.string().uuid(),

    messageId: z.string().uuid(),

    conversationId: z.string().uuid(),

    ownerUserId: z.number().int(),

    recipientUserId: z.number().int(),

    durationSeconds: z.number().int(),

    startedAt: z.string(),

    expiresAt: z.string(),

    endedAt: z.string().nullable(),

    endReason: z.string().nullable(),

    lastUpdatedAt: z.string().nullable(),

    sequence: z.string(),

    status: z.enum(

        Object.values(LOCATION_STATUS)

    ),

    position: positionResponse.nullable()

});


// ===========================================
// LOCATION CHAT MESSAGE RESPONSE
// ===========================================

const locationMessageResponse = z.object({

    id: z.string().uuid(),

    conversationId: z.string().uuid(),

    senderId: z.number().int(),

    receiverId: z.number().int(),

    clientMessageId: z.string().uuid(),

    message: z.string(),

    messageType: z.enum([

        MESSAGE_TYPES.LOCATION,

        MESSAGE_TYPES.LIVE_LOCATION

    ]),

    createdAt: z.string(),

    sequence: z.string(),

    deliveredAt: z.string().nullable(),

    readAt: z.string().nullable(),

    status: z.enum([

        "SENT",

        "DELIVERED",

        "READ"

    ]),

    location: currentLocationResponse.nullable(),

    liveLocationSessionId:

        z.string().uuid().nullable()

});


// ===========================================
// PAGINATION RESPONSE
// ===========================================

const paginationResponse = z.object({

    page: z.number().int(),

    limit: z.number().int()

});


// ===========================================
// SUCCESS RESPONSE WRAPPER
// ===========================================

const successResponse = (dataSchema) => {

    return z.object({

        success: z.literal(true),

        message: z.string(),

        data: dataSchema

    });
};


// ===========================================
// ERROR RESPONSE
// ===========================================

const errorResponse = z.object({

    success: z.literal(false),

    message: z.string(),

    code: z.string().optional(),

    data: z.object({

        session: sessionResponse

    }).optional()

});


// ===========================================
// DOCUMENTED ERROR STATUS CODES
// ===========================================

const errorResponses = {

    403: {

        description: "Location access denied",

        content: {

            "application/json": {

                schema: errorResponse

            }
        }
    },

    404: {

        description: "Location session not found",

        content: {

            "application/json": {

                schema: errorResponse

            }
        }
    },

    409: {

        description: "Location session or update conflict",

        content: {

            "application/json": {

                schema: errorResponse

            }
        }
    }

};


// ===========================================
// DISABLE HTTP CACHING
// ===========================================

const noStore = (req, res, next) => {

    res.set(

        "Cache-Control",

        "no-store"

    );

    next();
};


// ===========================================
// COMMON LOCATION ROUTE REGISTRATION
// ===========================================

const registerLocationRoute = (config) => {

    registerRoute(router, {

        basePath: BASE_PATH,

        tag: "Live Location",

        auth: true,

        middleware: [noStore],

        ...config,

        additionalResponses: {

            ...errorResponses,

            ...config.additionalResponses

        }

    });
};


// ===========================================
// 1. SHARE CURRENT LOCATION
// ===========================================

const shareResponse = successResponse(

    z.object({

        message: locationMessageResponse,

        isDuplicate: z.boolean()

    })

);


registerLocationRoute({

    method: "post",

    path: "/share",

    summary: "Share current location with a contact",

    body: shareCurrentLocationSchema,

    status: 201,

    response: shareResponse,

    additionalResponses: {

        200: {

            description: "Existing location message returned",

            content: {

                "application/json": {

                    schema: shareResponse

                }
            }
        }

    },

    handler: locationController.shareCurrentLocation

});


// ===========================================
// 2. START LIVE LOCATION
// ===========================================

const startResponse = successResponse(

    z.object({

        message: locationMessageResponse,

        session: sessionResponse,

        isDuplicate: z.boolean()

    })

);


registerLocationRoute({

    method: "post",

    path: "/live/start",

    summary: "Start a live location sharing session",

    body: startLiveLocationSchema,

    status: 201,

    response: startResponse,

    additionalResponses: {

        200: {

            description: "Existing sharing session returned",

            content: {

                "application/json": {

                    schema: startResponse

                }
            }
        }

    },

    handler: locationController.startLiveLocation

});


// ===========================================
// 3. GET ACTIVE LOCATION SESSIONS
// Fixed route must come before /live/:sessionId
// ===========================================

registerLocationRoute({

    method: "get",

    path: "/live/active",

    summary: "Get authorized active location sessions",

    query: paginationSchema,

    response: z.object({

        success: z.literal(true),

        message: z.string(),

        data: z.array(sessionResponse),

        pagination: paginationResponse

    }),

    handler: locationController.getActiveLocations

});


// ===========================================
// 4. GET LIVE LOCATION SESSION
// ===========================================

registerLocationRoute({

    method: "get",

    path: "/live/:sessionId",

    summary: "Get live location session details",

    params: locationSessionIdSchema,

    response: successResponse(

        z.object({

            session: sessionResponse

        })

    ),

    handler: locationController.getLiveLocation

});


// ===========================================
// 5. UPDATE LIVE LOCATION
// ===========================================

registerLocationRoute({

    method: "post",

    path: "/live/:sessionId/update",

    summary: "Update the latest live GPS position",

    params: locationSessionIdSchema,

    body: locationUpdateBodySchema,

    response: successResponse(

        z.object({

            session: sessionResponse,

            isDuplicate: z.boolean()

        })

    ),

    additionalResponses: {

        429: {

            description: "Location updates are too frequent"

        }

    },

    handler: locationController.updateLiveLocation

});


// ===========================================
// 6. STOP LIVE LOCATION SHARING
// ===========================================

registerLocationRoute({

    method: "post",

    path: "/live/:sessionId/stop",

    summary: "Stop live location sharing",

    params: locationSessionIdSchema,

    response: successResponse(

        z.object({

            session: sessionResponse,

            isDuplicate: z.boolean()

        })

    ),

    handler: locationController.stopLiveLocation

});


export default router;