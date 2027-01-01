import { Router } from "express";
import { z } from "zod";
import { registerRoute } from "../utils/registerRoute.js";
import { rateLimit } from "express-rate-limit";
import * as v from "../validators/family.validator.js";
import * as c from "../controllers/family.controller.js";

const router = Router();
const invitationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many invitation requests" },
});
const date = z.string();
const family = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string(),
  photo: z.string().nullable(),
  created_at: date,
});
const member = z.object({
  family_id: z.string().uuid().optional(),
  user_id: z.number(),
  role: z.string(),
  relationship: z.string(),
  joined_at: date,
});
const invitation = z.object({
  id: z.string().uuid(),
  family_id: z.string().uuid(),
  created_by: z.number(),
  expires_at: date,
  created_at: date,
  status: z.string(),
  decided_by: z.number().nullable(),
  decided_at: date.nullable(),
});
const result = {
  listFamilies: z.array(
    family.extend({
      role: z.string(),
      relationship: z.string(),
      member_count: z.number(),
    }),
  ),
  create: family,
  update: family,
  detail: z.object({
    membership: member,
    members: z.array(member.extend({ name: z.string() })),
    activity: z.array(
      z.object({
        action: z.string(),
        actor_id: z.number(),
        subject_id: z.number().nullable(),
        created_at: date,
      }),
    ),
  }),
  editMember: member,
  remove: z.object({ user_id: z.number() }),
  transfer: z.object({ user_id: z.number() }),
  invite: invitation.extend({ token: z.string() }),
  invitations: z.array(invitation),
  revoke: invitation,
  respond: invitation,
};
const add = (method, path, handler, summary, params, body, middleware = []) =>
  registerRoute(router, {
    method,
    path,
    handler,
    summary,
    params,
    body,
    middleware,
    response: z.object({
      success: z.boolean(),
      data: result[Object.keys(c).find((key) => c[key] === handler)],
    }),
    basePath: "/api/v1/families",
    tag: "Families",
    auth: true,
    additionalResponses: {
      403: { description: "Family access denied" },
      404: { description: "Record unavailable" },
      409: { description: "Membership or invitation conflict" },
    },
  });
add("get", "/", c.listFamilies, "List my families");
add("post", "/", c.create, "Create family", undefined, v.familyInput);
add(
  "post",
  "/invitations/respond",
  c.respond,
  "Accept or reject a single-use invitation",
  undefined,
  v.responseInput,
  [invitationLimiter],
);
add("get", "/:id", c.detail, "Family member roster and activity", v.familyId);
add("put", "/:id", c.update, "Update family", v.familyId, v.familyInput);
add(
  "patch",
  "/:id/members/:userId",
  c.editMember,
  "Change role or relationship",
  v.memberId,
  v.memberInput,
);
add(
  "delete",
  "/:id/members/:userId",
  c.remove,
  "Remove member or leave family",
  v.memberId,
);
add(
  "post",
  "/:id/ownership/:userId",
  c.transfer,
  "Transfer ownership",
  v.memberId,
);
add("get", "/:id/invitations", c.invitations, "Invitation history", v.familyId);
add(
  "post",
  "/:id/invitations",
  c.invite,
  "Generate invitation",
  v.familyId,
  v.invitationInput,
  [invitationLimiter],
);
add(
  "delete",
  "/:id/invitations/:inviteId",
  c.revoke,
  "Revoke invitation",
  v.inviteId,
);
export default router;
