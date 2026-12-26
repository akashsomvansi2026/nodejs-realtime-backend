import { z } from "zod";
import {
    optionalPhoneSchema
} from "./contact.validator.js";
const userFields = {

    name: z.string()
        .trim()
        .min(2)
        .max(100),

    email: z.string()
        .trim()
        .email()
        .max(255)
        .toLowerCase(),

    phone: optionalPhoneSchema
};

// Create user validation
export const createUserSchema = z.object({

    ...userFields,

    password: z.string()
        .min(8, "Minimum 8 characters required")
        .max(128)

}).strict();

// Update user validation
export const updateUserSchema = z.object({

    ...userFields

}).strict();

// User ID validation
export const userIdSchema = z.object({

    id: z.string()
        .regex(/^[1-9]\d*$/)
        .transform(Number)
        .refine(
            id => id <= 2147483647,
            "Invalid user ID"
        )
});

export const updateUserStatusSchema = z.object({

    isActive: z.boolean()

}).strict();