
const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");
const { enabled } = require('../employees/employee.identity');

const {
  getWorkspaceUsers,
} = require("../../integrations/asana/asana.users.client");

const {
  getAssignedTasks,
} = require("../../integrations/asana/asana.tasks.client");

const {
  calculateStats,
} = require("./asanaStats.service");

const {
  validateMonth,
} = require("./asanaStats.validation");

const getWorkspaceGid = () => {
  const gid = process.env.ASANA_WORKSPACE_GID;

  if (!gid || !/^\d+$/.test(gid)) {
    throw new ApiError(
      503,
      "Asana workspace is not configured"
    );
  }

  return gid;
};

const getUsers = async ({ authoritative = false } = {}) => {
  const workspaceGid = getWorkspaceGid();

  const asanaUsers = await getWorkspaceUsers(
    workspaceGid, { force: authoritative }
  );

  const gids = asanaUsers.map((u) => String(u.gid));

  // Explicitly linked active MongoDB accounts.
  const linkedUsers = await User.find({
    asanaUserGid: { $in: gids },
    status: "active",
  })
    .select("_id name email employeeId asanaUserGid")
    .lean();

  const links = new Map(
    linkedUsers.map((u) => [
      String(u.asanaUserGid),
      u,
    ])
  );

  const users = asanaUsers
    .filter((u) => !u.isGuest || (enabled() && links.has(String(u.gid))))
    .map((u) => {
      const linked = links.get(String(u.gid));

      return {
        asanaUserGid: String(u.gid),
        name: u.name || "Unknown",
        email: u.email || "",
        isGuest: Boolean(u.isGuest),
        isAdmin: Boolean(u.isAdmin),
        linked: Boolean(linked),
        mongoUserId: linked
          ? String(linked._id)
          : null,
      };
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name)
    );

  return {
    workspaceGid,
    cache: asanaUsers.cache || null,
    total: users.length,
    linked: users.filter((u) => u.linked).length,
    notLinked: users.filter((u) => !u.linked).length,
    users,
  };
};

const getUserStats = async (asanaUserGid, month) => {
  if (
    typeof asanaUserGid !== "string" ||
    !/^\d+$/.test(asanaUserGid)
  ) {
    throw new ApiError(400, "Invalid Asana user GID");
  }

  validateMonth(month);

  const workspaceGid = getWorkspaceGid();

  // Security: only allow members of our configured workspace.
  const members = await getUsers({ authoritative: true });

  const member = members.users.find(
    (u) => u.asanaUserGid === asanaUserGid
  );

  if (!member) {
    throw new ApiError(
      404,
      "Asana user not found in configured workspace"
    );
  }

  const tasks = await getAssignedTasks(
    workspaceGid,
    asanaUserGid
  );

  const result = calculateStats(tasks, month);

  return {
    user: member,
    month,
    workspaceGid,
    source: "asana_live",
    calculatedAt: new Date().toISOString(),
    summary: result.summary,
    tasks: result.tasks,
    noDeadlineTasks: result.noDeadlineTasks,
    report: result.report,
    cache: tasks.cache || null,
  };
};

module.exports = {
  getUsers,
  getUserStats,
};
