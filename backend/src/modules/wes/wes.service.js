
const GoalPlan = require("../goals/goalPlan.model");
const { timed } = require('../../utils/performance');

const {
  getEmployeeStats,
} = require("../asanaStats/asanaStats.service");

const {
  validateMonth,
  validateEmployeeId,
} = require("../asanaStats/asanaStats.validation");

const round = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const calculateGoalScore = (goals) => {
  return round(
    goals.reduce(
      (total, goal) =>
        total +
        (goal.progressPct * goal.weight) / 100,
      0
    )
  );
};

const getWes = async (employeeId, month) => {
  validateEmployeeId(employeeId);
  validateMonth(month);

  const plan = await timed('database', 'goals.wes', () => GoalPlan.findOne({
    employee: employeeId,
    type: "monthly",
    period: month,
  }).lean());

  const base = {
    month,
    employeeId,
    status: "unavailable",
    score: null,
    asanaScore: null,
    goalScore: null,
    goalPlanStatus: plan?.status || "missing",
    weights: {
      asana: 50,
      goals: 50,
    },
    reason: null,
    calculatedAt: new Date().toISOString(),
    source: "live_provisional",
  };

  if (!plan || plan.status !== "approved") {
    return {
      ...base,
      reason: !plan
        ? "No monthly goal plan submitted"
        : plan.status === "pending"
          ? "Monthly goal plan is awaiting approval"
          : "Monthly goal plan was rejected",
    };
  }

  if (
    plan.goals.length !== 3 ||
    Math.round(
      plan.goals.reduce(
        (sum, goal) => sum + goal.weight * 100,
        0
      )
    ) !== 10000
  ) {
    return {
      ...base,
      reason: "Monthly goal plan has invalid weights",
    };
  }

  const goalScore = calculateGoalScore(plan.goals);

  // Reuse existing Asana statistics rather than
  // implementing task calculations again.
  const asana = await getEmployeeStats(
    employeeId,
    month
  );

  const summary = asana.summary;
  base.cache = asana.cache || null;

  if (summary.total === 0) {
    return {
      ...base,
      employee: asana.employee,
      goalScore,
      reason: "No Asana tasks due in this reporting month",
      asanaSummary: summary,
    };
  }

  if (summary.unknown > 0) {
    return {
      ...base,
      employee: asana.employee,
      goalScore,
      reason:
        "Some completed Asana tasks have unknown completion times",
      asanaSummary: summary,
    };
  }

  const asanaScore = summary.onTimePct;

  const score = round(
    asanaScore * 0.5 + goalScore * 0.5
  );

  return {
    ...base,
    employee: asana.employee,
    status: "provisional",
    reason: null,
    score,
    asanaScore,
    goalScore,
    asanaSummary: summary,
    goalSummary: {
      planId: plan._id,
      period: plan.period,
      revision: plan.revision,
      goals: plan.goals.map((goal) => ({
        templateId: goal.templateId,
        title: goal.title,
        weight: goal.weight,
        progressPct: goal.progressPct,
      })),
    },
  };
};

module.exports = {
  getWes,
  calculateGoalScore,
};
