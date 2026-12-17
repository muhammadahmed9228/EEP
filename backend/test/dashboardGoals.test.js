const test = require("node:test");
const assert = require("node:assert/strict");
const GoalPlan = require("../src/modules/goals/goalPlan.model");
const { getAllPlans } = require("../src/modules/goals/goalPlan.service");
const { validateListQuery } = require("../src/modules/goals/goalPlan.validation");

test("dashboard goal lookup filters the employee before pagination", async (t) => {
  let criteria;
  const chain = { populate: () => chain, sort: () => chain, skip: () => chain, limit: () => chain, lean: async () => [] };
  t.mock.method(GoalPlan, "find", (filter) => { criteria = filter; return chain; });
  t.mock.method(GoalPlan, "countDocuments", async (filter) => { assert.equal(filter.employee, "507f1f77bcf86cd799439011"); return 0; });
  await getAllPlans({ employee: "507f1f77bcf86cd799439011", type: "monthly", period: "2026-12" });
  assert.equal(criteria.employee, "507f1f77bcf86cd799439011");
  assert.equal(criteria.period, "2026-12");
});

test("invalid employee filter cannot reach the database", () => {
  assert.throws(() => validateListQuery({ employee: "bad" }), /Invalid employee/);
});
