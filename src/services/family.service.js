import { randomUUID, randomBytes, createHash } from "node:crypto";
import * as repo from "../repositories/family.repository.js";
import { AppError } from "../utils/AppError.js";

const hash = (token) => createHash("sha256").update(token).digest("hex");
const fail = (message, status = 403) => {
  throw new AppError(message, status);
};
const managers = ["OWNER", "ADMIN"];

async function authorize(db, id, user, roles) {
  await repo.lock(db, id);
  const member = await repo.member(db, id, user);
  if (!member || (roles && !roles.includes(member.role)))
    fail("Family access denied");
  return member;
}

export const list = (user) => repo.list(user);
export const create = (user, input) =>
  repo.transaction(async (db) => {
    const family = await repo.create(db, randomUUID(), input);
    await repo.add(db, family.id, user, "OWNER", "Other");
    await repo.audit(db, family.id, user, "FAMILY_CREATED");
    return family;
  });
export const detail = (user, id) =>
  repo.transaction(async (db) => {
    const membership = await authorize(db, id, user);
    return {
      membership,
      members: await repo.members(db, id),
      activity: await repo.activity(db, id),
    };
  });
export const update = (user, id, input) =>
  repo.transaction(async (db) => {
    await authorize(db, id, user, managers);
    const family = await repo.update(db, id, input);
    await repo.audit(db, id, user, "FAMILY_UPDATED");
    return family;
  });
export const editMember = (user, id, target, input) =>
  repo.transaction(async (db) => {
    const actor = await authorize(db, id, user);
    const member = await repo.member(db, id, target);
    if (!member) fail("Member not found", 404);
    if (input.role && (actor.role !== "OWNER" || member.role === "OWNER"))
      fail("Only the owner can change member roles");
    if (input.relationship && user !== target && !managers.includes(actor.role))
      fail("Family access denied");
    if (input.role) {
      await repo.changeRole(db, id, target, input.role);
      if (!managers.includes(input.role))
        await repo.revokeByCreator(db, id, target);
    }
    if (input.relationship)
      await repo.relationship(db, id, target, input.relationship);
    await repo.audit(db, id, user, "MEMBER_UPDATED", target);
    return repo.member(db, id, target);
  });
export const remove = (user, id, target) =>
  repo.transaction(async (db) => {
    const actor = await authorize(db, id, user);
    const member = await repo.member(db, id, target);
    if (!member) fail("Member not found", 404);
    if (member.role === "OWNER" && (user !== target || (await repo.members(db, id)).length > 1)) fail("Transfer ownership before leaving", 409);
    if (
      user !== target &&
      actor.role !== "OWNER" &&
      !(actor.role === "ADMIN" && !managers.includes(member.role))
    )
      fail("Family access denied");
    await repo.revokeByCreator(db, id, target);
    await repo.remove(db, id, target);
    await repo.audit(db, id, user, "MEMBER_LEFT", target);
    return { user_id: target };
  });
export const transfer = (user, id, target) =>
  repo.transaction(async (db) => {
    await authorize(db, id, user, ["OWNER"]);
    if (user === target || !(await repo.member(db, id, target)))
      fail("Choose another family member", 400);
    await repo.changeRole(db, id, user, "ADMIN");
    await repo.changeRole(db, id, target, "OWNER");
    await repo.audit(db, id, user, "OWNERSHIP_TRANSFERRED", target);
    return { user_id: target };
  });
export const invite = (user, id, hours) =>
  repo.transaction(async (db) => {
    await authorize(db, id, user, managers);
    const token = randomBytes(32).toString("base64url");
    const invitation = await repo.invite(
      db,
      randomUUID(),
      id,
      user,
      hash(token),
      hours,
    );
    await repo.audit(db, id, user, "INVITATION_CREATED");
    return { ...invitation, token };
  });
export const invitations = (user, id) =>
  repo.transaction(async (db) => {
    await authorize(db, id, user, managers);
    return repo.invitations(db, id);
  });
export const revoke = (user, id, inviteId) =>
  repo.transaction(async (db) => {
    await authorize(db, id, user, managers);
    const invitation = await repo.invitation(db, id, inviteId);
    if (!invitation || invitation.status !== "PENDING")
      fail("Invitation unavailable", 404);
    await repo.audit(db, id, user, "INVITATION_REVOKED");
    return repo.decide(db, id, inviteId, user, "REVOKED");
  });
export const respond = (user, token, accept, relationship) =>
  repo.transaction(async (db) => {
    const found = await repo.lookup(db, hash(token));
    if (!found) fail("Invitation unavailable", 404);
    const id = found.family_id;
    await repo.lock(db, id);
    const invitation = await repo.invitation(db, id, found.id);
    if (!invitation.valid || invitation.status !== "PENDING")
      fail("Invitation expired or unavailable", 409);
    if (await repo.member(db, id, user)) fail("Already a family member", 409);
    if (accept) await repo.add(db, id, user, "MEMBER", relationship);
    await repo.audit(
      db,
      id,
      user,
      accept ? "MEMBER_JOINED" : "INVITATION_REJECTED",
      user,
    );
    return repo.decide(
      db,
      id,
      found.id,
      user,
      accept ? "ACCEPTED" : "REJECTED",
    );
  });

export const notificationRecipients = (id) =>
  repo.transaction(async (db) => {
    await repo.lock(db, id);
    return (await repo.members(db, id)).map((member) => member.user_id);
  });
