import * as service from "../services/family.service.js";
import { getIO } from "../sockets/index.js";
import { SOCKET_ROOMS } from "../constants/socket.rooms.js";

import { asyncHandler } from "../utils/asyncHandler.js";

const notify = async (id, extra) => {
  try {
    const io = getIO();
    // Send only a refresh hint, with no family or member data.
    const members = await service.notificationRecipients(id);
    for (const member of members)
      io.to(SOCKET_ROOMS.user(member)).emit("family:changed");
    if (extra) io.to(SOCKET_ROOMS.user(extra)).emit("family:changed");
  } catch {
    // REST remains authoritative when sockets are unavailable.
  }
};
const handler = (work, changed = false) =>
  asyncHandler(async (req, res) => {
    const user = req.user.id;
    const { params = {}, body = {} } = req.validated ?? {};
    const data = await work(user, params, body);
    if (changed) {
      const id = params.id ?? data.family_id ?? data.id;
      await notify(id, params.userId);
    }
    res.json({ success: true, data });
  });
export const listFamilies = handler((user) => service.list(user));
export const create = handler((user, p, b) => service.create(user, b), true);
export const detail = handler((user, p) => service.detail(user, p.id));
export const update = handler(
  (user, p, b) => service.update(user, p.id, b),
  true,
);
export const editMember = handler(
  (user, p, b) => service.editMember(user, p.id, p.userId, b),
  true,
);
export const remove = handler(
  (user, p) => service.remove(user, p.id, p.userId),
  true,
);
export const transfer = handler(
  (user, p) => service.transfer(user, p.id, p.userId),
  true,
);
export const invite = handler(
  (user, p, b) => service.invite(user, p.id, b.hours),
  true,
);
export const invitations = handler((user, p) =>
  service.invitations(user, p.id),
);
export const revoke = handler(
  (user, p) => service.revoke(user, p.id, p.inviteId),
  true,
);
export const respond = handler(
  (user, p, b) => service.respond(user, b.token, b.accept, b.relationship),
  true,
);
