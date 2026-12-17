const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/modules/users/user.model");

test("legacy Asana metadata no longer blocks login saves or changes portal role", async () => {
  const user = User.hydrate({
    _id: "507f1f77bcf86cd799439011",
    name: "CEO", email: "ceo@example.com", role: "superadmin",
    status: "active", asanaAccountType: "superadmin",
  });
  user.lastLoginAt = new Date();
  await user.validate();
  assert.equal(user.asanaAccountType, null);
  assert.equal(user.role, "superadmin");
  assert.equal(user.isModified("asanaAccountType"), true);
});

test("valid Asana metadata is retained and new invalid assignments are rejected", async () => {
  for (const type of ["admin", "member", "guest", null]) {
    const user = User.hydrate({ name: "User", email: "user@example.com", asanaAccountType: type });
    await user.validate();
    assert.equal(user.asanaAccountType, type);
  }
  const created = new User({ name: "User", email: "user@example.com", asanaAccountType: "superadmin" });
  await assert.rejects(created.validate(), /asanaAccountType/);
  const existing = User.hydrate({ name: "User", email: "user@example.com", asanaAccountType: "member" });
  existing.asanaAccountType = "superadmin";
  await assert.rejects(existing.validate(), /asanaAccountType/);
});
