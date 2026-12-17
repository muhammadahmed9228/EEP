const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateStats } = require("../src/modules/asanaStats/asanaStats.service");
const { getAssignedTasks } = require("../src/integrations/asana/asana.tasks.client");

test("timed tasks become overdue immediately while date-only tasks have the full day", () => {
  const result = calculateStats([
    { gid: "1", due_at: "2026-12-07T05:00:00Z", completed: false },
    { gid: "2", due_on: "2026-12-07", completed: false },
    { gid: "3", completed: false },
  ], "2026-12", { now: new Date("2026-12-07T06:00:00Z") });
  assert.equal(result.summary.overdue, 1);
  assert.equal(result.summary.pending, 1);
  assert.equal(result.summary.total, 2);
  assert.equal(result.noDeadlineTasks.length, 1);
  assert.equal(result.report.visibility, "connection_access_only");
});

test("duplicate tasks across pages do not inflate statistics", async () => {
  let calls = 0;
  const httpClient = { get: async () => ({ data: { data: [{ gid: "one" }], next_page: ++calls === 1 ? { offset: "next" } : null } }) };
  const tasks = await getAssignedTasks("1", "2", { httpClient });
  assert.equal(tasks.length, 1);
  assert.equal(calls, 2);
});

test("invalid payloads and repeating pagination fail rather than returning partial totals", async () => {
  await assert.rejects(getAssignedTasks("1", "2", { httpClient: { get: async () => ({ data: {} }) } }), /Invalid Asana task response/);
  await assert.rejects(getAssignedTasks("1", "2", { httpClient: { get: async () => ({ data: { data: [], next_page: { offset: "repeat" } } }) } }), /pagination/);
});
