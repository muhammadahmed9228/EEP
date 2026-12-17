const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../src/modules/users/user.model");
const audit = require("../src/modules/audit/audit.service");
const service = require("../src/modules/employees/employee.management.service");
const { cleanEmployee } = require("../src/modules/employees/employee.management.validation");
const attendanceAccess = require("../src/modules/attendanceAccess/attendanceAccess.service");
const accessState = require("../src/modules/employees/employee.access");

test("access summary exposes state without credentials", () => {
  const state = accessState({ passwordHash: "secret", googleSub: "private", inviteTokenHash: "private", inviteTokenExpiresAt: new Date(Date.now() + 60000) });
  assert.equal(state.passwordSet, true);
  assert.equal(state.inviteStatus, "pending");
  assert.equal(state.passwordHash, undefined);
  assert.equal(state.inviteTokenHash, undefined);
  assert.equal(accessState({ inviteTokenExpiresAt: new Date(0) }).inviteStatus, "expired");
});

test("employee payloads cannot change privileged roles or login identity", () => {
  assert.throws(() => cleanEmployee({ name: "Person", email: "x@example.com", role: "superadmin" }), /Unsupported fields/);
  assert.throws(() => cleanEmployee({ email: "other@example.com" }, true), /Unsupported fields/);
  assert.throws(() => cleanEmployee({ joiningDate: "2026-02-30" }, true), /Invalid joiningDate/);
});

test("deactivation revokes sessions and invitations; HR cannot change CEO", async (t) => {
  const user = { _id: new mongoose.Types.ObjectId(), name: "Employee", email: "e@example.com", role: "employee", status: "active", sessionVersion: 2, inviteTokenHash: "old", inviteTokenExpiresAt: new Date(), save: async () => {} };
  const actor = { _id: new mongoose.Types.ObjectId(), role: "admin" };
  t.mock.method(mongoose.connection, "transaction", async (fn) => fn({}));
  t.mock.method(User, "findById", () => ({ select: () => ({ session: async () => user }) }));
  t.mock.method(audit, "createLog", async () => {});
  let queued = false;
  t.mock.method(attendanceAccess, "createLifecycle", async () => { queued = true; return "pending-test"; });
  const result = await service.updateStatus(String(user._id), "inactive", actor);
  assert.equal(result.attendanceOperationId, "pending-test");
  assert.equal(queued, true);
  assert.equal(user.sessionVersion, 3);
  assert.equal(user.inviteTokenHash, null);
  assert.equal(user.inviteTokenExpiresAt, null);
  user.role = "superadmin";
  await assert.rejects(service.updateStatus(String(user._id), "active", actor), /Cannot modify CEO/);
});
