import { z } from "zod";

import {
    isValidPhone
} from "../utils/phone.js";

// Shared phone validator for all modules
export const phoneSchema = z.string()
    .trim()
    .min(1)
    .max(40)
    .refine(
        isValidPhone,
        "Invalid mobile number"
    );

export const optionalPhoneSchema = phoneSchema
    .nullable()
    .optional();

const contactNameSchema = z.string()
    .trim()
    .min(1)
    .max(100);

// Add new contact
export const addContactSchema = z.object({

    name: contactNameSchema,

    phone: phoneSchema

}).strict();

// Sync mobile contacts
export const syncContactsSchema = z.object({

    contacts: z.array(addContactSchema)
        .min(1)
        .max(50)

}).strict();

// Rename saved contact
export const updateContactSchema = z.object({

    name: contactNameSchema

}).strict();

// Contact UUID
export const contactIdSchema = z.object({

    id: z.string().uuid()

});

const userIdSchema = z.number()
    .int()
    .positive()
    .max(2147483647);

// Block user
export const blockUserSchema = z.object({

    userId: userIdSchema

}).strict();

// Unblock user path parameter
export const blockedUserIdSchema = z.object({

    userId: z.string()
        .regex(/^[1-9]\d*$/)
        .transform(Number)
        .refine(
            id => id <= 2147483647,
            "Invalid user ID"
        )

});