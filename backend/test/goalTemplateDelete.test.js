const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const GoalTemplate = require("../src/modules/goals/goalTemplate.model");
const audit = require("../src/modules/audit/audit.service");
const { deleteGoal } = require("../src/modules/goals/goalTemplate.service");

test("deletion validates IDs and reports a missing template", async (t) => {
  await assert.rejects(deleteGoal("bad", {}), /Invalid goal ID/);
  t.mock.method(mongoose.connection, "transaction", async (fn) => fn({}));
  t.mock.method(GoalTemplate, "findOneAndDelete", async () => null);
  const log = t.mock.method(audit, "createLog", async () => {});
  await assert.rejects(deleteGoal("507f1f77bcf86cd799439011", {}), /Goal not found/);
  assert.equal(log.mock.callCount(), 0);
});

test("deletes the library template and audits its snapshot in the same transaction", async (t) => {
  const session = {};
  const id = "507f1f77bcf86cd799439011";
  const actor = { _id: "actor", role: "superadmin" };
  t.mock.method(mongoose.connection, "transaction", async (fn) => fn(session));
  const remove = t.mock.method(GoalTemplate, "findOneAndDelete", async () => ({ _id: id, title: "Example" }));
  const log = t.mock.method(audit, "createLog", async () => {});
  assert.deepEqual(await deleteGoal(id, actor), { id });
  assert.deepEqual(remove.mock.calls[0].arguments, [{ _id: id }, { session }]);
  const entry = log.mock.calls[0].arguments[0];
  assert.equal(entry.action, "GOAL_TEMPLATE_DELETED");
  assert.equal(entry.metadata.template.title, "Example");
  assert.equal(entry.session, session);
});
