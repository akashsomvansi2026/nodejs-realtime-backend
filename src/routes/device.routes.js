import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { registerRoute } from "../utils/registerRoute.js";
import { AppError } from "../utils/AppError.js";
import * as service from "../services/device.service.js";

const router = Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
const id = z.object({ id: z.uuid() });
const name = z.string().trim().min(1).max(100);
const coords = {
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
};
const pairingLimiter = rateLimit({
  windowMs: 600000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many pairing attempts" },
});
const trackingLimiter = rateLimit({
  windowMs: 60000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many tracking requests" },
});
const add = (method, path, summary, handler, options = {}) =>
  registerRoute(router, {
    method,
    path,
    summary,
    basePath: "/api/v1/devices",
    tag: "Devices",
    auth: true,
    ...options,
    handler: async (req, res) =>
      res
        .status(options.status ?? 200)
        .json({ success: true, data: await handler(req) }),
  });
const user = (req) => req.user.id;
const device = (req) => req.validated.params.id;
const body = (req) => req.validated.body;
add("get", "/", "List owned devices", (req) => service.listDevices(user(req)));
add(
  "post",
  "/",
  "Register device",
  (req) => service.createDevice(user(req), body(req).name),
  { body: z.object({ name }).strict(), status: 201 },
);
add(
  "post",
  "/pair",
  "Redeem single-use pairing code",
  (req) => service.redeemPairing(body(req).code),
  {
    auth: false,
    middleware: [pairingLimiter],
    body: z.object({ code: z.string().regex(/^(?:[0-9]{6}|[0-9]{8}|[A-Za-z0-9_-]{43})$/) }).strict(),
  },
);
add(
  "post",
  "/push-tokens",
  "Register notification installation",
  (req) => service.registerPush(user(req), req.sessionId, body(req).token),
  { body: z.object({ token: z.string().trim().min(20).max(4096) }).strict() },
);
add(
  "delete",
  "/push-tokens/:id",
  "Remove notification installation",
  (req) => service.removePush(user(req), device(req)),
  { params: id },
);
add(
  "patch",
  "/:id",
  "Update device",
  (req) => service.updateDevice(user(req), device(req), body(req)),
  {
    params: id,
    body: z
      .object({ name: name.optional(), enabled: z.boolean().optional() })
      .strict()
      .refine((v) => Object.keys(v).length > 0),
  },
);
add(
  "post",
  "/:id/pairing",
  "Generate pairing code",
  (req) => service.createPairing(user(req), device(req)),
  { params: id, middleware: [pairingLimiter] },
);
add(
  "post",
  "/:id/revoke",
  "Revoke tracker access",
  (req) => service.revokeDevice(user(req), device(req)),
  { params: id },
);
add(
  "post",
  "/:id/positions",
  "Upload tracker GPS sample",
  (req) => {
    const match = req.headers.authorization?.match(
      /^Bearer ([A-Za-z0-9_-]{43})$/i,
    );
    if (!match) throw new AppError("Device credential required", 401);
    return service.recordPosition(device(req), match[1], body(req));
  },
  {
    auth: false,
    security: [{ deviceBearer: [] }],
    additionalResponses: {
      401: { description: "Invalid or revoked device credential" },
    },
    params: id,
    middleware: [trackingLimiter],
    body: z
      .object({
        ...coords,
        sampleId: z.uuid(),
        accuracy: z.number().min(0).max(100000).optional(),
        recordedAt: z.iso
          .datetime()
          .refine(
            (v) =>
              Date.parse(v) <= Date.now() + 300000 &&
              Date.parse(v) >= Date.now() - 30 * 86400000,
            "Sample timestamp outside accepted range",
          ),
      })
      .strict(),
  },
);
add(
  "get",
  "/:id/positions",
  "Read location history",
  (req) =>
    service.history(
      user(req),
      device(req),
      req.validated.query.limit,
      req.validated.query.before,
    ),
  {
    params: id,
    query: z.object({
      limit: z.coerce.number().int().min(1).max(500).default(100),
      before: z.iso.datetime().optional(),
    }),
  },
);
add(
  "get",
  "/:id/geofences",
  "List geofences",
  (req) => service.listFences(user(req), device(req)),
  { params: id },
);
add(
  "post",
  "/:id/geofences",
  "Create circular geofence",
  (req) => service.createFence(user(req), device(req), body(req)),
  {
    params: id,
    body: z
      .object({ ...coords, name, radiusM: z.number().int().min(25).max(10000) })
      .strict(),
    status: 201,
  },
);
add(
  "delete",
  "/:id/geofences/:fenceId",
  "Delete geofence",
  (req) =>
    service.deleteFence(user(req), device(req), req.validated.params.fenceId),
  { params: id.extend({ fenceId: z.uuid() }) },
);
add(
  "get",
  "/:id/alerts",
  "Read geofence alerts",
  (req) => service.listAlerts(user(req), device(req)),
  { params: id },
);
export default router;

