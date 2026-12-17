const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../src/modules/users/user.model");
const client = require("../src/integrations/asana/asana.client");
const audit = require("../src/modules/audit/audit.service");
const service = require("../src/modules/employees/employee.asanaSync.service");

test("sync matches GID before email, preserves roles, creates once, and reconciles departures", async (t) => {
  process.env.ASANA_WORKSPACE_GID = "123";
  process.env.ASANA_SYNC_EMAIL_DOMAIN = "company.com";
  const rows = [
    { _id: "1", name: "Old", email: "old@company.com", asanaUserGid: "11", role: "superadmin", status: "inactive" },
    { _id: "2", name: "Email", email: "EMAIL@company.com", role: "admin", status: "active" },
    { _id: "3", email: "gone@company.com", asanaUserGid: "33", asanaWorkspaceGid: "123", status: "active" },
    { _id: "4", email: "elsewhere@company.com", asanaUserGid: "44", asanaWorkspaceGid: "999", status: "active" },
  ];
  t.mock.method(client, "getWorkspaceUsers", async () => [
    { gid: "11", name: "Renamed", email: "new@company.com", isActive: true },
    { gid: "22", name: "Email", email: "email@company.com", isActive: true },
    { gid: "55", name: "New", email: "newperson@company.com", isActive: true },
    { gid: "66", name: "Outside", email: "x@external.com", isActive: true },
    { gid: "77", name: "Inactive", email: "inactive@company.com", isActive: false },
  ]);
  t.mock.method(User, "find", () => ({ select: () => ({ lean: async () => rows }) }));
  t.mock.method(User, "updateOne", async (filter, update) => Object.assign(rows.find((u) => u._id === filter._id), update.$set));
  t.mock.method(User, "create", async (docs) => rows.push(...docs.map((u) => ({ ...u, _id: "5" }))));
  t.mock.method(mongoose.connection, "transaction", async (fn) => fn({}));
  const logs = t.mock.method(audit, "createLog", async () => {});
  const first = await service.syncAsanaEmployees("123", { _id: "actor" });
  assert.equal(first.created, 1);
  assert.equal(first.updated, 2);
  assert.equal(first.unlinked, 1);
  assert.equal(rows[0].name, "Renamed");
  assert.equal(rows[0].role, "superadmin");
  assert.equal(rows[0].status, "active");
  assert.equal(rows[1].asanaUserGid, "22");
  assert.equal(rows[1].role, "admin");
  assert.equal(rows[2].asanaSyncStatus, "Unlinked");
  assert.equal(rows[3].asanaSyncStatus, undefined);
  const second = await service.syncAsanaEmployees("123", { _id: "actor" });
  assert.equal(second.created, 0);
  assert.equal(second.unlinked, 0);
  assert.equal(rows.length, 5);
  assert.equal(logs.mock.callCount(), 2);
  await assert.rejects(service.syncAsanaEmployees("999", {}), /configured Asana workspace/);
});

test("failed snapshot never starts database reconciliation", async (t) => {
  process.env.ASANA_WORKSPACE_GID = "123";
  t.mock.method(client, "getWorkspaceUsers", async () => { throw new Error("pagination failure"); });
  const tx = t.mock.method(mongoose.connection, "transaction", async () => {});
  await assert.rejects(service.syncAsanaEmployees("123", {}), /pagination failure/);
  assert.equal(tx.mock.callCount(), 0);
});
