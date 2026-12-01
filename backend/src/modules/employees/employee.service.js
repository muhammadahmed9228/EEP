
const mongoose = require("mongoose");
const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");
const auditService = require("../audit/audit.service");
const handleDatabaseError = require("../../utils/databaseError");
const asanaClient = require(
  "../../integrations/asana/asana.client"
);

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toEmployeeDTO = (user) => ({
  id: user._id.toString(),
  employeeId: user.employeeId || null,
  name: user.name,
  email: user.email,
  picture: user.picture || null,
  department: user.department || null,
  designation: user.designation || null,
  joiningDate: user.joiningDate || null,
  workSchedule: user.workSchedule || null,
  role: user.role,
  status: user.status,
  asanaUserGid: user.asanaUserGid || null,
  asanaAccountType: user.asanaAccountType || null,
  asanaLastSyncedAt: user.asanaLastSyncedAt || null,
  createdAt: user.createdAt,
});

const getEmployees = async (filters) => {
  const query = {};

  if (filters.role) query.role = filters.role;
  if (filters.status) query.status = filters.status;

  if (filters.search) {
    const pattern = escapeRegex(filters.search);

    query.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { email: { $regex: pattern, $options: "i" } },
      { employeeId: { $regex: pattern, $options: "i" } },
      { department: { $regex: pattern, $options: "i" } },
    ];
  }

  const skip = (filters.page - 1) * filters.limit;

  const [employees, total] = await Promise.all([
    User.find(query)
      .sort({ name: 1, _id: 1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),

    User.countDocuments(query),
  ]);

  return {
    employees: employees.map(toEmployeeDTO),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
};

const getEmployeeById = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid employee ID");
  }

  const employee = await User.findById(id).lean();

  if (!employee) {
    throw new ApiError(404, "Employee not found");
  }

  return toEmployeeDTO(employee);
};

const getMyProfile = async (userId) => {
  return getEmployeeById(userId);
};

const getAsanaWorkspaces = async () => {
  return asanaClient.getWorkspaces();
};

const resolveAsanaAccountType = (match) =>
  match.isGuest ? "guest" : match.isAdmin ? "admin" : "member";

const buildAsanaMatches = async (
  workspaceGid,
  { includeGuests = false } = {}
) => {
  const rawAsanaUsers = await asanaClient.getWorkspaceUsers(
    workspaceGid
  );

  const asanaUsers = includeGuests
    ? rawAsanaUsers
    : rawAsanaUsers.filter((user) => !user.isGuest);

  const emails = asanaUsers
    .filter((user) => user.email)
    .map((user) => user.email.trim().toLowerCase());

  const existingUsers = await User.find({
    email: { $in: emails },
  })
    .select("_id name email status asanaUserGid")
    .lean();

  const byEmail = new Map(
    existingUsers.map((user) => [user.email, user])
  );

  return asanaUsers.map((asanaUser) => {
    const email = asanaUser.email
      ?.trim()
      .toLowerCase() || null;

    const existing = email ? byEmail.get(email) : null;

    let matchStatus = "not_found";
    if (!email) {
      matchStatus = "missing_email";
    } else if (existing) {
      if (existing.status !== "active") {
        matchStatus = "inactive";
      } else if (
        existing.asanaUserGid &&
        existing.asanaUserGid !== asanaUser.gid
      ) {
        matchStatus = "conflict";
      } else {
        matchStatus = "matched";
      }
    }

    return {
      asanaUserGid: asanaUser.gid,
      name: asanaUser.name,
      email,
      picture: asanaUser.photo?.image_128x128 || null,
      isGuest: Boolean(asanaUser.isGuest),
      isAdmin: Boolean(asanaUser.isAdmin),
      mongoUserId: existing
        ? existing._id.toString()
        : null,
      matchStatus,
    };
  });
};

const previewAsanaSync = async (
  workspaceGid,
  options = {}
) => {
  const matches = await buildAsanaMatches(
    workspaceGid,
    options
  );

  return {
    total: matches.length,
    matched: matches.filter(
      (item) => item.matchStatus === "matched"
    ).length,
    unmatched: matches.filter(
      (item) => item.matchStatus === "not_found"
    ).length,
    inactive: matches.filter(
      (item) => item.matchStatus === "inactive"
    ).length,
    conflicts: matches.filter(
      (item) => item.matchStatus === "conflict"
    ).length,
    users: matches,
  };
};

const syncAsanaEmployees = async (
  workspaceGid,
  options = {}
) => {
  const matches = await buildAsanaMatches(
    workspaceGid,
    options
  );

  let linked = 0;
  let skipped = 0;

  for (const match of matches) {
    if (match.matchStatus !== "matched") {
      skipped++;
      continue;
    }

    const result = await User.updateOne(
      {
        _id: match.mongoUserId,
        status: "active",
        $or: [
          { asanaUserGid: match.asanaUserGid },
          { asanaUserGid: { $exists: false } },
          { asanaUserGid: null },
        ],
      },
      {
        $set: {
          asanaUserGid: match.asanaUserGid,
          asanaAccountType: resolveAsanaAccountType(match),
          asanaLastSyncedAt: new Date(),
        },
      }
    );

    if (result.matchedCount) linked++;
    else skipped++;
  }

  return {
    total: matches.length,
    linked,
    skipped,
  };
};

const importAndSyncAsanaEmployees = async (
  workspaceGid,
  actor,
  options = {}
) => {
  const matches = await buildAsanaMatches(
    workspaceGid,
    options
  );

  const gids = matches.map((m) => String(m.asanaUserGid));
  const existingWithGid = await User.find({
    asanaUserGid: { $in: gids },
  })
    .select("_id asanaUserGid")
    .lean();

  const takenGids = new Map(
    existingWithGid.map((u) => [
      String(u.asanaUserGid),
      u._id.toString(),
    ])
  );

  let created = 0;
  let linked = 0;
  let skipped = 0;

  try {
    await mongoose.connection.transaction(async (session) => {
      const now = new Date();
      const toCreate = [];

      for (const match of matches) {
        if (match.matchStatus === "matched") {
          const result = await User.updateOne(
            {
              _id: match.mongoUserId,
              status: "active",
              $or: [
                { asanaUserGid: match.asanaUserGid },
                { asanaUserGid: { $exists: false } },
                { asanaUserGid: null },
              ],
            },
            {
              $set: {
                asanaUserGid: match.asanaUserGid,
                asanaAccountType: resolveAsanaAccountType(match),
                asanaLastSyncedAt: now,
              },
            },
            { session }
          );

          if (result.matchedCount) linked++;
          else skipped++;
          continue;
        }

        if (match.matchStatus === "not_found" && match.email) {
          if (takenGids.has(String(match.asanaUserGid))) {
            skipped++;
            continue;
          }

          toCreate.push({
            name: match.name?.trim() || match.email.split("@")[0],
            email: match.email,
            asanaUserGid: String(match.asanaUserGid),
            asanaAccountType: resolveAsanaAccountType(match),
            picture: match.picture || null,
            role: "employee",
            status: "active",
            asanaLastSyncedAt: now,
          });
          continue;
        }

        skipped++;
      }

      if (toCreate.length > 0) {
        await User.insertMany(toCreate, { session });
        created = toCreate.length;
      }

      await auditService.createLog({
        actor,
        action: "EMPLOYEES_IMPORTED",
        metadata: {
          source: "asana_sync",
          workspaceGid,
          created,
          linked,
          skipped,
        },
        session,
      });
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }

  return {
    total: matches.length,
    created,
    linked,
    skipped,
  };
};

module.exports = {
  getEmployees,
  getEmployeeById,
  getMyProfile,
  getAsanaWorkspaces,
  previewAsanaSync,
  syncAsanaEmployees,
  importAndSyncAsanaEmployees,
};
