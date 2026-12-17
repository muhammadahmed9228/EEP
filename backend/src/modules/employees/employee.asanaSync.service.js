const mongoose = require("mongoose");
const User = require("../users/user.model");
const client = require("../../integrations/asana/asana.client");
const audit = require("../audit/audit.service");
const ApiError = require("../../utils/ApiError");
const handleDatabaseError = require("../../utils/databaseError");

const configuredWorkspace = (gid) => {
  const configured = process.env.ASANA_WORKSPACE_GID;
  if (!configured || !/^\d+$/.test(configured)) {
    throw new ApiError(503, "ASANA_WORKSPACE_GID is not configured");
  }
  if (gid !== configured) throw new ApiError(400, "Only the configured Asana workspace can be synchronized");
  return configured;
};

const buildSnapshot = async (gid, { includeGuests = false } = {}) => {
  configuredWorkspace(gid);
  // Reconciliation starts only after every page has been successfully fetched.
  const memberships = await client.getWorkspaceUsers(gid, { includeInactive: true });
  const existing = await User.find({}).select("_id name email status role asanaUserGid asanaWorkspaceGid asanaSyncStatus attendanceIdentityEmail").lean();
  const domain = (process.env.ASANA_SYNC_EMAIL_DOMAIN || "").trim().toLowerCase().replace(/^@/, "");
  if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    throw new ApiError(503, "Invalid ASANA_SYNC_EMAIL_DOMAIN");
  }
  const users = [];
  const protectedGids = new Set();
  const activeGids = new Set(memberships.filter((u) => u.isActive === true).map((u) => String(u.gid)));
  const seenEmails = new Set();
  for (const u of memberships) {
    if (u.isActive !== true || (!includeGuests && u.isGuest)) continue;
    const email = (u.email || "").trim().toLowerCase();
    if (domain && email && email.split("@")[1] !== domain) continue;
    const asanaUserGid = String(u.gid);
    protectedGids.add(asanaUserGid);
    const gidMatch = existing.find((e) => e.asanaUserGid === asanaUserGid);
    const emailMatches = existing.filter((e) => e.email?.trim().toLowerCase() === email);
    const target = gidMatch || emailMatches[0];
    let matchStatus = target ? "matched" : "not_found";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !u.name?.trim()) matchStatus = "invalid_user";
    else if (seenEmails.has(email) || emailMatches.length > 1 ||
      (gidMatch && emailMatches.some((e) => String(e._id) !== String(gidMatch._id))) ||
      (target?.asanaUserGid && target.asanaUserGid !== asanaUserGid) ||
      (target?.asanaWorkspaceGid && target.asanaWorkspaceGid !== gid)) matchStatus = "conflict";
    seenEmails.add(email);
    users.push({ asanaUserGid, name: u.name?.trim(), email, isGuest: u.isGuest, isAdmin: u.isAdmin, mongoUserId: target ? String(target._id) : null, previousEmail: target?.email || null, previousAttendanceIdentity: target?.attendanceIdentityEmail || null, matchStatus });
  }
  // Legacy links have no workspace marker; adopt them only if this snapshot contains their GID.
  const toUnlink = existing.filter((e) => e.asanaUserGid &&
    (e.asanaWorkspaceGid === gid || (!e.asanaWorkspaceGid && memberships.some((u) => String(u.gid) === e.asanaUserGid))) &&
    !activeGids.has(e.asanaUserGid) && !protectedGids.has(e.asanaUserGid) && e.asanaSyncStatus !== "Unlinked");
  return { users, toUnlink };
};

const previewAsanaSync = async (gid, options) => {
  const { users, toUnlink } = await buildSnapshot(gid, options);
  return {
    total: users.length, users,
    matched: users.filter((u) => u.matchStatus === "matched").length,
    unmatched: users.filter((u) => u.matchStatus === "not_found").length,
    conflicts: users.filter((u) => u.matchStatus === "conflict").length,
    unlinked: toUnlink.length,
  };
};

const sync = async (gid, actor, options = {}) => {
  const { users, toUnlink } = await buildSnapshot(gid, options);
  try {
    return await mongoose.connection.transaction(async (session) => {
      const result = { total: users.length, created: 0, updated: 0, unlinked: 0, errors: [], linked: 0, skipped: 0 };
      const now = new Date();
      for (const u of users) {
        if (!["matched", "not_found"].includes(u.matchStatus)) {
          result.errors.push({ asanaUserGid: u.asanaUserGid, reason: u.matchStatus });
          result.skipped++;
          continue;
        }
        const fields = {
          name: u.name, email: u.email, asanaUserGid: u.asanaUserGid,
          ...(u.previousEmail && u.previousEmail.trim().toLowerCase() !== u.email ? { attendanceIdentityReviewRequired: true, attendanceIdentityEmail: u.previousAttendanceIdentity || u.previousEmail.trim().toLowerCase() } : {}),
          asanaWorkspaceGid: gid, asanaSyncStatus: "Linked", status: "active",
          asanaAccountType: u.isGuest ? "guest" : u.isAdmin ? "admin" : "member",
          asanaLastSyncedAt: now,
        };
        if (u.mongoUserId) {
          await User.updateOne({ _id: u.mongoUserId }, { $set: fields }, { session });
          result.updated++;
          result.linked++;
        } else {
          await User.create([{ ...fields, role: "employee" }], { session });
          result.created++;
        }
      }
      for (const u of toUnlink) {
        await User.updateOne({ _id: u._id }, { $set: { asanaSyncStatus: "Unlinked", asanaWorkspaceGid: gid, asanaLastSyncedAt: now } }, { session });
        result.unlinked++;
      }
      await audit.createLog({ actor, action: "EMPLOYEES_IMPORTED", metadata: { source: "asana_sync", workspaceGid: gid, ...result }, session });
      return result;
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

const getAsanaWorkspaces = async () => {
  const gid = configuredWorkspace(process.env.ASANA_WORKSPACE_GID);
  return (await client.getWorkspaces()).filter((w) => String(w.gid) === gid);
};

module.exports = { getAsanaWorkspaces, previewAsanaSync, syncAsanaEmployees: sync, importAndSyncAsanaEmployees: sync };
