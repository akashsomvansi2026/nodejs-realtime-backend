import { z } from "zod";
export const familyId = z.object({ id: z.string().uuid() });
export const memberId = familyId.extend({
  userId: z.coerce.number().int().positive().max(2147483647),
});
export const inviteId = familyId.extend({ inviteId: z.string().uuid() });
export const relationship = z.enum([
  "Father",
  "Mother",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Spouse",
  "Grandfather",
  "Grandmother",
  "Other",
]);
export const familyInput = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).default(""),
  photo: z
    .string()
    .max(80000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
    .nullable()
    .optional(),
});
export const memberInput = z
  .object({
    role: z.enum(["ADMIN", "MEMBER", "GUARDIAN", "CHILD"]).optional(),
    relationship: relationship.optional(),
  })
  .refine(
    (value) => value.role || value.relationship,
    "Provide a role or relationship",
  );
export const invitationInput = z.object({
  hours: z.number().int().min(1).max(168).default(24),
});
export const responseInput = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  accept: z.boolean(),
  relationship: relationship.default("Other"),
});
