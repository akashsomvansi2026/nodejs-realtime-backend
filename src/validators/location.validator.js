import { z } from "zod";

import {

    LOCATION_DURATIONS,

    LOCATION_LIMITS

} from "../constants/location.constants.js";


// ========================================
// REUSABLE USER ID VALIDATION
// ========================================

const userIdSchema = z.number()

    .int()

    .positive()

    .max(2147483647);


// ========================================
// UUID VALIDATION
// ========================================

const uuidSchema = z.string().uuid();


// ========================================
// LATITUDE
// ========================================

const latitudeSchema = z.number()

    .finite()

    .min(LOCATION_LIMITS.MIN_LATITUDE)

    .max(LOCATION_LIMITS.MAX_LATITUDE);


// ========================================
// LONGITUDE
// ========================================

const longitudeSchema = z.number()

    .finite()

    .min(LOCATION_LIMITS.MIN_LONGITUDE)

    .max(LOCATION_LIMITS.MAX_LONGITUDE);


// ========================================
// GPS ACCURACY
// ========================================

const accuracySchema = z.number()

    .finite()

    .min(LOCATION_LIMITS.MIN_ACCURACY)

    .max(LOCATION_LIMITS.MAX_ACCURACY)

    .nullable()

    .optional();


// ========================================
// MOVEMENT SPEED
// ========================================

const speedSchema = z.number()

    .finite()

    .min(LOCATION_LIMITS.MIN_SPEED)

    .max(LOCATION_LIMITS.MAX_SPEED)

    .nullable()

    .optional();


// ========================================
// DEVICE HEADING
// ========================================

const headingSchema = z.number()

    .finite()

    .min(LOCATION_LIMITS.MIN_HEADING)

    .lt(LOCATION_LIMITS.MAX_HEADING)

    .nullable()

    .optional();


// ========================================
// GPS UPDATE SEQUENCE
// ========================================

const sequenceSchema = z.string()

    .regex(
        /^[1-9][0-9]{0,18}$/,
        "Sequence must be a positive integer string"
    )

    .refine(

        value =>

            value.length < 19 ||

            (
                value.length === 19 &&
                value <= LOCATION_LIMITS.MAX_SEQUENCE
            ),

        {
            message: "Sequence exceeds maximum allowed value"
        }
    );


// ========================================
// GPS RECORDED TIME
// ========================================

const recordedAtSchema = z.iso.datetime({

    offset: true

});


// ========================================
// ALLOWED SHARING DURATION
// ========================================

const durationSchema = z.union([

    z.literal(
        LOCATION_DURATIONS.FIFTEEN_MINUTES
    ),

    z.literal(
        LOCATION_DURATIONS.ONE_HOUR
    ),

    z.literal(
        LOCATION_DURATIONS.EIGHT_HOURS
    )

]);


// ========================================
// SHARE CURRENT LOCATION
// ========================================

export const shareCurrentLocationSchema = z.object({

    receiverId: userIdSchema,

    clientMessageId: uuidSchema,

    latitude: latitudeSchema,

    longitude: longitudeSchema,

    accuracy: accuracySchema,

    consent: z.literal(true)

}).strict();


// ========================================
// START LIVE LOCATION
// ========================================

export const startLiveLocationSchema = z.object({

    receiverId: userIdSchema,

    clientMessageId: uuidSchema,

    durationSeconds: durationSchema,

    consent: z.literal(true)

}).strict();


// ========================================
// LIVE LOCATION UPDATE
// REST API BODY
// ========================================

export const locationUpdateBodySchema = z.object({

    latitude: latitudeSchema,

    longitude: longitudeSchema,

    accuracy: accuracySchema,

    speed: speedSchema,

    heading: headingSchema,

    sequence: sequenceSchema,

    recordedAt: recordedAtSchema

}).strict();


// ========================================
// LIVE LOCATION UPDATE
// SOCKET.IO PAYLOAD
// ========================================

export const locationUpdateSchema =
    locationUpdateBodySchema.extend({

        sessionId: uuidSchema

    }).strict();


// ========================================
// SESSION ID VALIDATION
// ========================================

export const locationSessionIdSchema = z.object({

    sessionId: uuidSchema

}).strict();