
const mongoose = require("mongoose");
const GoalTemplate = require("./goalTemplate.model");
const auditService = require("../audit/audit.service");
const ApiError = require("../../utils/ApiError");

const {
  validateGoal,
  validateGoalQuery,
} = require("./goalTemplate.validation");

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toDTO = (goal) => ({
  id: goal._id.toString(),
  title: goal.title,
  description: goal.description,
  type: goal.type,
  kpi: goal.kpi,
  target: goal.target,
  category: goal.category,
  status: goal.status,
  createdBy: goal.createdBy,
  updatedBy: goal.updatedBy,
  createdAt: goal.createdAt,
  updatedAt: goal.updatedAt,
});

const normalize = (value) => value ?? null;

const getGoalById = async (id, actor) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid goal ID");
  }

  const goal = await GoalTemplate.findById(id).lean();

  if (!goal) {
    throw new ApiError(404, "Goal not found");
  }

  if (
    actor.role === "employee" &&
    goal.status !== "active"
  ) {
    throw new ApiError(404, "Goal not found");
  }

  return toDTO(goal);
};

const getGoals = async (params, actor) => {
  const isAdmin = ["admin", "superadmin"].includes(
    actor.role
  );

  const filters = validateGoalQuery(params, isAdmin);

  const query = {};

  if (filters.type) query.type = filters.type;
  if (filters.status) query.status = filters.status;

  if (filters.search) {
    const pattern = escapeRegex(filters.search);

    query.$or = [
      { title: { $regex: pattern, $options: "i" } },
      { kpi: { $regex: pattern, $options: "i" } },
      { category: { $regex: pattern, $options: "i" } },
    ];
  }

  const [goals, total] = await Promise.all([
    GoalTemplate.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((filters.page - 1) * filters.limit)
      .limit(filters.limit)
      .lean(),

    GoalTemplate.countDocuments(query),
  ]);

  return {
    goals: goals.map(toDTO),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
};

const createGoal = async (payload, actor) => {
  const data = validateGoal(payload);

  return mongoose.connection.transaction(async (session) => {
    const [goal] = await GoalTemplate.create(
      [{
        ...data,
        createdBy: actor._id,
      }],
      { session }
    );

    await auditService.createLog({
      actor,
      action: "GOAL_TEMPLATE_CREATED",
      targetId: goal._id,
      targetModel: "GoalTemplate",
      changes: Object.entries(data).map(
        ([field, value]) => ({
          field,
          oldValue: null,
          newValue: value,
        })
      ),
      session,
    });

    return toDTO(goal);
  });
};

const updateGoal = async (id, payload, actor) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid goal ID");
  }

  const data = validateGoal(payload, true);

  return mongoose.connection.transaction(async (session) => {
    const goal = await GoalTemplate.findById(id)
      .session(session);

    if (!goal) {
      throw new ApiError(404, "Goal not found");
    }

    if (goal.status === "archived") {
      throw new ApiError(
        409,
        "Archived goals cannot be edited"
      );
    }

    const changes = [];

    for (const [field, value] of Object.entries(data)) {
      const oldValue = normalize(goal[field]);

      if (oldValue !== value) {
        changes.push({
          field,
          oldValue,
          newValue: value,
        });

        goal[field] = value;
      }
    }

    if (!changes.length) return toDTO(goal);

    goal.updatedBy = actor._id;
    await goal.save({ session });

    await auditService.createLog({
      actor,
      action: "GOAL_TEMPLATE_UPDATED",
      targetId: goal._id,
      targetModel: "GoalTemplate",
      changes,
      session,
    });

    return toDTO(goal);
  });
};

const updateGoalStatus = async (id, status, actor) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid goal ID");
  }

  if (!["active", "archived"].includes(status)) {
    throw new ApiError(400, "Invalid goal status");
  }

  return mongoose.connection.transaction(async (session) => {
    const goal = await GoalTemplate.findById(id)
      .session(session);

    if (!goal) {
      throw new ApiError(404, "Goal not found");
    }

    if (goal.status === status) return toDTO(goal);

    const previousStatus = goal.status;

    goal.status = status;
    goal.updatedBy = actor._id;

    await goal.save({ session });

    await auditService.createLog({
      actor,
      action: "GOAL_TEMPLATE_STATUS_CHANGED",
      targetId: goal._id,
      targetModel: "GoalTemplate",
      changes: [{
        field: "status",
        oldValue: previousStatus,
        newValue: status,
      }],
      session,
    });

    return toDTO(goal);
  });
};

const deleteGoal = async (id, actor) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid goal ID");
  return mongoose.connection.transaction(async (session) => {
    const goal = await GoalTemplate.findOneAndDelete({ _id: id }, { session });
    if (!goal) throw new ApiError(404, "Goal not found");
    await auditService.createLog({
      actor,
      action: "GOAL_TEMPLATE_DELETED",
      targetId: goal._id,
      targetModel: "GoalTemplate",
      metadata: { template: toDTO(goal) },
      session,
    });
    return { id: goal._id.toString() };
  });
};

module.exports = {
  deleteGoal,
  getGoals,
  getGoalById,
  createGoal,
  updateGoal,
  updateGoalStatus,
};
