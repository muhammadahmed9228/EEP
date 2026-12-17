const test = require("node:test");
const assert = require("node:assert/strict");
const AuditLog = require("../src/modules/audit/audit.model");
const { getLogs } = require("../src/modules/audit/audit.service");

test("all schema actions can be filtered and older pages retain pagination", async (t) => {
  let seenFilter;
  let skipped;
  const chain = {
    sort: () => chain,
    skip: (n) => { skipped = n; return chain; },
    limit: () => chain,
    lean: async () => [{ _id: "audit", action: "GOAL_TEMPLATE_DELETED", target: {}, metadata: { template: { title: "Deleted goal" }, event: "DELETE", token: "must-not-return" }, changes: [] }],
  };
  t.mock.method(AuditLog, "find", (filter) => { seenFilter = filter; return chain; });
  t.mock.method(AuditLog, "countDocuments", async () => 66);
  for (const action of AuditLog.schema.path("action").enumValues) {
    const result = await getLogs({ action, page: 2, limit: 20 });
    assert.equal(seenFilter.action, action);
    assert.equal(skipped, 20);
    assert.equal(result.pagination.totalPages, 4);
    assert.equal(result.logs[0].target.label, "Deleted goal");
    assert.equal(result.logs[0].metadata.token, undefined);
    assert.equal(result.logs[0].metadata.event, "DELETE");
    assert.ok(result.actions.includes("GOAL_PLAN_APPROVED"));
  }
});

test("invalid audit filters are rejected", async () => {
  await assert.rejects(getLogs({ action: "FAKE" }), /Invalid audit action/);
  await assert.rejects(getLogs({ page: 0 }), /Invalid pagination/);
  await assert.rejects(getLogs({ from: "yesterday" }), /Invalid audit date/);
  await assert.rejects(getLogs({ from: "2026-12-08T00:00:00Z", to: "2026-12-07T00:00:00Z" }), /Start date/);
});
