
const AuditLog = require("./audit.model");
const ApiError = require("../../utils/ApiError");

const createLog = async ({
  actor,
  action,
  targetId = null,
  targetModel = "User",
  changes = [],
  metadata = {},
  session = null,
}) => {
  const [log] = await AuditLog.create(
    [
      {
        actor: {
          userId: actor._id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
        },
        action,
        target: {
          model: targetModel,
          id: targetId,
        },
        changes,
        metadata,
      },
    ],
    session ? { session } : {}
  );

  return log;
};

const getLogs = async (query) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new ApiError(400, "Invalid pagination");
  }

  const filter = {};

  if (query.action) {
    const allowed = [
      "EMPLOYEE_CREATED",
      "EMPLOYEE_UPDATED",
      "EMPLOYEE_STATUS_CHANGED",
      "EMPLOYEES_IMPORTED",
    ];

    if (!allowed.includes(query.action)) {
      throw new ApiError(400, "Invalid audit action");
    }

    filter.action = query.action;
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

module.exports = {
  createLog,
  getLogs,
};
