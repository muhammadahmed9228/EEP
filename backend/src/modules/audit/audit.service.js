
const AuditLog = require("./audit.model");
const ApiError = require("../../utils/ApiError");
const mongoose = require("mongoose");
const actions = () => AuditLog.schema.path("action").enumValues;
const safeMetadata = (metadata = {}) => Object.fromEntries(
  ["event", "source", "workspaceGid", "created", "updated", "unlinked", "linked", "skipped", "count", "type", "period", "revision", "reviewComment", "expiresAt", "templateId"]
    .filter((key) => metadata[key] !== undefined).map((key) => [key, metadata[key]])
);

const createLog = async ({
  actor,
  action,
  targetId = null,
  targetModel = "User",
  changes = [],
  metadata = {},
  session = null,
  targetLabel = null,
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
          label: targetLabel || metadata.template?.title || changes.find((c) => ["name", "title"].includes(c.field))?.newValue || null,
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
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);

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
    const allowed = actions();

    if (!allowed.includes(query.action)) {
      throw new ApiError(400, "Invalid audit action");
    }

    filter.action = query.action;
  }

  if (query.search) {
    if (typeof query.search !== "string" || query.search.length > 100) throw new ApiError(400, "Search must be at most 100 characters");
    const pattern = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["actor.name", "actor.email", "action", "metadata.event", "target.label"].map((field) => ({ [field]: { $regex: pattern, $options: "i" } }));
  }
  for (const [key, operator] of [["from", "$gte"], ["to", "$lte"]]) {
    if (!query[key]) continue;
    if (typeof query[key] !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(query[key]) || !Number.isFinite(Date.parse(query[key]))) throw new ApiError(400, "Invalid audit date");
    filter.createdAt = { ...filter.createdAt, [operator]: new Date(query[key]) };
  }
  if (filter.createdAt?.$gte > filter.createdAt?.$lte) throw new ApiError(400, "Start date must precede end date");

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    AuditLog.countDocuments(filter),
  ]);

  const targets = new Map();
  for (const model of AuditLog.schema.path("target.model").enumValues) {
    const ids = logs.filter((log) => log.target?.model === model && log.target?.id).map((log) => log.target.id);
    if (!ids.length || !mongoose.models[model]) continue;
    const records = await mongoose.models[model].find({ _id: { $in: ids } }).select("name email title period type employeeId").lean();
    for (const record of records) targets.set(`${model}:${record._id}`, record);
  }
  return {
    actions: actions(),
    logs: logs.map((log) => {
      const record = targets.get(`${log.target?.model}:${log.target?.id}`);
      const label = log.target?.label || log.metadata?.template?.title || record?.name || record?.title || record?.period;
      return { ...log, metadata: safeMetadata(log.metadata), target: { ...log.target, label: label || null, email: record?.email || null } };
    }),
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
