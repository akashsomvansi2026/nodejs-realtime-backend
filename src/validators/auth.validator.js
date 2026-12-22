import { z } from "zod";

const emailSchema = z.string()
    .trim()
    .email("Invalid email address")
    .max(255)
    .toLowerCase();

export const registerSchema = z.object({

    name: z.string()
        .trim()
        .min(2, "Name is required")
        .max(100),

    email: emailSchema,

    phone: z.string()
        .regex(/^\+?[0-9]{10,14}$/)
        .nullable()
        .optional(),

    password: z.string()
        .min(8, "Minimum 8 characters required")
        .max(128)

}).strict();

export const loginSchema = z.object({

    email: emailSchema,

    password: z.string()
        .min(1, "Password is required")
        .max(128)

}).strict();

export const refreshSchema = z.object({

    refreshToken: z.string()
        .regex(
            /^[a-f0-9]{96}$/,
            "Invalid refresh token"
        )

}).strict();

export const logoutSchema = refreshSchema;