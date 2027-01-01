import { pool } from "../config/database.js";

export async function transaction(work) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

const rows = async (db, sql, args) => (await db.query(sql, args)).rows;
const first = async (db, sql, args) => (await rows(db, sql, args))[0];

export const list = (user) =>
  rows(
    pool,
    `SELECT f.*, m.role, m.relationship,
    (SELECT count(*)::int FROM family_members WHERE family_id=f.id) AS member_count
    FROM families f JOIN family_members m ON f.id=m.family_id WHERE m.user_id=$1 ORDER BY f.created_at`,
    [user],
  );
export const lock = (db, id) =>
  first(db, "SELECT id FROM families WHERE id=$1 FOR UPDATE", [id]);
export const member = (db, id, user) =>
  first(db, "SELECT * FROM family_members WHERE family_id=$1 AND user_id=$2", [
    id,
    user,
  ]);
export const members = (db, id) =>
  rows(
    db,
    `SELECT m.user_id, u.name, m.role, m.relationship, m.joined_at
    FROM family_members m JOIN users u ON u.id=m.user_id WHERE m.family_id=$1 ORDER BY m.joined_at`,
    [id],
  );
export const create = (db, id, input) =>
  first(
    db,
    "INSERT INTO families(id,name,description,photo) VALUES($1,$2,$3,$4) RETURNING *",
    [id, input.name, input.description, input.photo ?? null],
  );
export const update = (db, id, input) =>
  first(
    db,
    "UPDATE families SET name=$2, description=$3, photo=$4 WHERE id=$1 RETURNING *",
    [id, input.name, input.description, input.photo ?? null],
  );
export const add = (db, id, user, role, relationship) =>
  first(
    db,
    "INSERT INTO family_members(family_id,user_id,role,relationship) VALUES($1,$2,$3,$4) RETURNING *",
    [id, user, role, relationship],
  );
export const remove = (db, id, user) =>
  db.query("DELETE FROM family_members WHERE family_id=$1 AND user_id=$2", [
    id,
    user,
  ]);
export const changeRole = (db, id, user, role) =>
  db.query(
    "UPDATE family_members SET role=$3 WHERE family_id=$1 AND user_id=$2",
    [id, user, role],
  );
export const relationship = (db, id, user, value) =>
  db.query(
    "UPDATE family_members SET relationship=$3 WHERE family_id=$1 AND user_id=$2",
    [id, user, value],
  );
export const audit = (db, id, user, action, subject = null) =>
  db.query(
    "INSERT INTO family_audit(family_id,actor_id,action,subject_id) VALUES($1,$2,$3,$4)",
    [id, user, action, subject],
  );
export const activity = (db, id) =>
  rows(
    db,
    "SELECT action,actor_id,subject_id,created_at FROM family_audit WHERE family_id=$1 ORDER BY id DESC LIMIT 30",
    [id],
  );
const invitationFields =
  "id,family_id,created_by,expires_at,created_at,status,decided_by,decided_at";
export const invite = (db, id, family, user, hash, hours) =>
  first(
    db,
    `INSERT INTO family_invitations(id,family_id,created_by,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+$5*interval '1 hour') RETURNING ${invitationFields}`,
    [id, family, user, hash, hours],
  );
export const invitations = (db, id) =>
  rows(
    db,
    `SELECT ${invitationFields} FROM family_invitations WHERE family_id=$1 ORDER BY created_at DESC LIMIT 100`,
    [id],
  );
export const lookup = (db, hash) =>
  first(db, "SELECT family_id,id FROM family_invitations WHERE token_hash=$1", [
    hash,
  ]);
export const invitation = (db, id, inviteId) =>
  first(
    db,
    `SELECT ${invitationFields}, expires_at>now() AS valid FROM family_invitations WHERE family_id=$1 AND id=$2`,
    [id, inviteId],
  );
export const decide = (db, id, inviteId, user, status) =>
  first(
    db,
    `UPDATE family_invitations SET status=$4,decided_by=$3,decided_at=now() WHERE family_id=$1 AND id=$2 RETURNING ${invitationFields}`,
    [id, inviteId, user, status],
  );
export const revokeByCreator = (db, id, user) =>
  db.query(
    "UPDATE family_invitations SET status='REVOKED',decided_at=now() WHERE family_id=$1 AND created_by=$2 AND status='PENDING'",
    [id, user],
  );
