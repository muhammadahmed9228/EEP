
const mongoose = require("mongoose");

const GoalPlan = require("./goalPlan.model");
const GoalTemplate = require("./goalTemplate.model");
const User = require("../users/user.model");

const ApiError = require("../../utils/ApiError");
const auditService = require("../audit/audit.service");

const {
  validateSelection,
  validateDecision,
  validateProgress,
  validateListQuery,
} = require("./goalPlan.validation");

const handleDatabaseError = require("../../utils/databaseError");

const serialize = (plan) => {
  const p = plan.toObject ? plan.toObject() : plan;

  return {
    id: p._id.toString(),
    employee: p.employee,
    type: p.type,
    period: p.period,
    goals: p.goals.map((goal) => ({
      templateId: goal.templateId,
      title: goal.title,
      description: goal.description,
      kpi: goal.kpi,
      target: goal.target,
      category: goal.category,
      weight: goal.weight,
      progressPct: goal.progressPct,
      comment: goal.comment,
      updatedAt: goal.updatedAt,
    })),
    status: p.status,
    reviewComment: p.reviewComment,
    reviewedBy: p.reviewedBy,
    reviewedAt: p.reviewedAt,
    revision: p.revision,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
};

const findPlan = async (id, session = null) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid goal plan ID");
  }

  const query = GoalPlan.findById(id);
  if (session) query.session(session);

  const plan = await query;

  if (!plan) {
    throw new ApiError(404, "Goal plan not found");
  }

  return plan;
};

const buildGoals = async (selection, session) => {
  const ids = selection.goals.map((g) => g.templateId);

  const templates = await GoalTemplate.find({
    _id: { $in: ids },
    type: selection.type,
    status: "active",
  })
    .session(session)
    .lean();

  if (templates.length !== ids.length) {
    throw new ApiError(
      400,
      "All selected templates must exist, be active, and match the goal type"
    );
  }

  const byId = new Map(
    templates.map((template) => [
      template._id.toString(),
      template,
    ])
  );

  return selection.goals.map(({ templateId, weight }) => {
    const template = byId.get(templateId);

    return {
      templateId: template._id,
      title: template.title,
      description: template.description,
      kpi: template.kpi,
      target: template.target,
      category: template.category,
      weight,
      progressPct: 0,
      comment: "",
      updatedAt: null,
    };
  });
};

// Employee submits or resubmits selected goals.
const submitPlan = async (payload, actor) => {
  const selection = validateSelection(payload);

  try {
    return await mongoose.connection.transaction(
      async (session) => {
        const goals = await buildGoals(selection, session);

        let plan = await GoalPlan.findOne({
          employee: actor._id,
          type: selection.type,
          period: selection.period,
        }).session(session);

        let action = "GOAL_PLAN_SUBMITTED";

        if (plan) {
          if (plan.status !== "rejected") {
            throw new ApiError(
              409,
              "A pending or approved plan already exists for this period"
            );
          }

          plan.goals = goals;
          plan.status = "pending";
          plan.reviewComment = "";
          plan.reviewedBy = null;
          plan.reviewedAt = null;
          plan.revision += 1;

          await plan.save({ session });
          action = "GOAL_PLAN_RESUBMITTED";
        } else {
          [plan] = await GoalPlan.create(
            [{
              employee: actor._id,
              type: selection.type,
              period: selection.period,
              goals,
              status: "pending",
            }],
            { session }
          );
        }

        await auditService.createLog({
          actor,
          action,
          targetId: plan._id,
          targetModel: "GoalPlan",
          metadata: {
            type: plan.type,
            period: plan.period,
            revision: plan.revision,
            templateIds: goals.map(
              (goal) => goal.templateId.toString()
            ),
          },
          session,
        });

        return serialize(plan);
      }
    );
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

// Employee's own submissions.
const getMyPlans = async (query, actor) => {
  const filters = validateListQuery(query);

  const criteria = { employee: actor._id };

  if (filters.type) criteria.type = filters.type;
  if (filters.status) criteria.status = filters.status;
  if (filters.period) criteria.period = filters.period;

  const [plans, total] = await Promise.all([
    GoalPlan.find(criteria)
      .sort({ createdAt: -1, _id: -1 })
      .skip((filters.page - 1) * filters.limit)
      .limit(filters.limit)
      .lean(),
    GoalPlan.countDocuments(criteria),
  ]);

  return {
    plans: plans.map(serialize),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
};

// HR/CEO review queue and history.
const getAllPlans = async (query) => {
  const filters = validateListQuery(query);
  const criteria = {};
  if (filters.employee) criteria.employee = filters.employee;

  if (filters.type) criteria.type = filters.type;
  if (filters.status) criteria.status = filters.status;
  if (filters.period) criteria.period = filters.period;

  const [plans, total] = await Promise.all([
    GoalPlan.find(criteria)
      .populate("employee", "name email employeeId department")
      .sort({ createdAt: -1, _id: -1 })
      .skip((filters.page - 1) * filters.limit)
      .limit(filters.limit)
      .lean(),
    GoalPlan.countDocuments(criteria),
  ]);

  return {
    plans: plans.map(serialize),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
};

const getPlanById = async (id, actor) => {
  const plan = await findPlan(id);

  const isAdmin = ["admin", "superadmin"].includes(
    actor.role
  );

  if (!isAdmin && !plan.employee.equals(actor._id)) {
    throw new ApiError(403, "Access denied");
  }

  return serialize(plan);
};

// HR/CEO approves or rejects pending submissions.
const reviewPlan = async (id, payload, actor) => {
  const { decision, comment } = validateDecision(payload);

  return mongoose.connection.transaction(async (session) => {
    const plan = await findPlan(id, session);

    if (plan.status !== "pending") {
      throw new ApiError(
        409,
        "Only pending goal plans can be reviewed"
      );
    }

    const owner = await User.findById(plan.employee)
      .session(session)
      .lean();

    if (!owner || owner.status !== "active") {
      throw new ApiError(
        409,
        "Cannot review an inactive employee's plan"
      );
    }

    plan.status = decision;
    plan.reviewComment = comment;
    plan.reviewedBy = actor._id;
    plan.reviewedAt = new Date();

    await plan.save({ session });

    await auditService.createLog({
      actor,
      action:
        decision === "approved"
          ? "GOAL_PLAN_APPROVED"
          : "GOAL_PLAN_REJECTED",
      targetId: plan._id,
      targetModel: "GoalPlan",
      changes: [{
        field: "status",
        oldValue: "pending",
        newValue: decision,
      }],
      metadata: {
        reviewComment: comment,
        revision: plan.revision,
      },
      session,
    });

    return serialize(plan);
  });
};

// Employee updates progress only after approval.
const updateProgress = async (id, payload, actor) => {
  const data = validateProgress(payload);

  return mongoose.connection.transaction(async (session) => {
    const plan = await findPlan(id, session);

    if (!plan.employee.equals(actor._id)) {
      throw new ApiError(403, "Access denied");
    }

    if (plan.status !== "approved") {
      throw new ApiError(
        409,
        "Goal plan must be approved before progress updates"
      );
    }

    const goal = plan.goals.find(
      (item) => item.templateId.toString() === data.templateId
    );

    if (!goal) {
      throw new ApiError(
        404,
        "Selected goal not found in this plan"
      );
    }

    const oldProgress = goal.progressPct;
    const oldComment = goal.comment;

    if (
      oldProgress === data.progressPct &&
      oldComment === data.comment
    ) {
      return serialize(plan);
    }

    goal.progressPct = data.progressPct;
    goal.comment = data.comment;
    goal.updatedAt = new Date();

    await plan.save({ session });

    await auditService.createLog({
      actor,
      action: "GOAL_PROGRESS_UPDATED",
      targetId: plan._id,
      targetModel: "GoalPlan",
      changes: [
        ...(oldProgress !== data.progressPct
          ? [{
              field: "progressPct",
              oldValue: oldProgress,
              newValue: data.progressPct,
            }]
          : []),
        ...(oldComment !== data.comment
          ? [{
              field: "comment",
              oldValue: oldComment,
              newValue: data.comment,
            }]
          : []),
      ],
      metadata: {
        templateId: data.templateId,
        period: plan.period,
        revision: plan.revision,
      },
      session,
    });

    return serialize(plan);
  });
};

module.exports = {
  submitPlan,
  getMyPlans,
  getAllPlans,
  getPlanById,
  reviewPlan,
  updateProgress,
};
