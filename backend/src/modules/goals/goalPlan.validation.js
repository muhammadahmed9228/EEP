
const ApiError = require("../../utils/ApiError");
const mongoose = require("mongoose");

const TYPES = ["monthly", "quarterly"];
const STATUSES = ["pending", "approved", "rejected"];

const validatePeriod = (type, period) => {
  if (typeof period !== "string") {
    throw new ApiError(400, "Reporting period is required");
  }

  if (type === "monthly") {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      throw new ApiError(400, "Use YYYY-MM for monthly goals");
    }
  } else if (type === "quarterly") {
    if (!/^\d{4}-Q[1-4]$/.test(period)) {
      throw new ApiError(400, "Use YYYY-Q1 to YYYY-Q4");
    }
  } else {
    throw new ApiError(400, "Invalid goal type");
  }

  const year = Number(period.slice(0, 4));

  if (year < 2000 || year > 2100) {
    throw new ApiError(400, "Invalid reporting year");
  }

  return period;
};

const validateSelection = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Invalid goal submission");
  }

  const allowed = ["type", "period", "goals"];

  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    throw new ApiError(400, "Unsupported submission fields");
  }

  const { type, period, goals } = body;

  if (!TYPES.includes(type)) {
    throw new ApiError(400, "Invalid goal type");
  }

  validatePeriod(type, period);

  const requiredCount = type === "monthly" ? 3 : 1;

  if (!Array.isArray(goals) || goals.length !== requiredCount) {
    throw new ApiError(
      400,
      `Exactly ${requiredCount} ${type} goal(s) required`
    );
  }

  const seen = new Set();

  const cleaned = goals.map((goal) => {
    if (
      !goal ||
      typeof goal !== "object" ||
      Array.isArray(goal) ||
      Object.keys(goal).some(
        (key) => !["templateId", "weight"].includes(key)
      )
    ) {
      throw new ApiError(400, "Invalid selected goal");
    }

    if (
      typeof goal.templateId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(goal.templateId)
    ) {
      throw new ApiError(400, "Invalid goal template ID");
    }

    const id = goal.templateId.toLowerCase();

    if (seen.has(id)) {
      throw new ApiError(400, "Duplicate selected goal");
    }

    seen.add(id);

    if (
      typeof goal.weight !== "number" ||
      !Number.isFinite(goal.weight) ||
      goal.weight <= 0 ||
      goal.weight > 100
    ) {
      throw new ApiError(400, "Invalid goal weight");
    }

    if (!Number.isInteger(goal.weight * 100)) {
      throw new ApiError(
        400,
        "Weights support up to two decimal places"
      );
    }

    return {
      templateId: id,
      weight: goal.weight,
    };
  });

  const totalWeight = cleaned.reduce(
    (total, goal) => total + Math.round(goal.weight * 100),
    0
  );

  if (totalWeight !== 10000) {
    throw new ApiError(
      400,
      "Goal weights must total exactly 100%"
    );
  }

  return { type, period, goals: cleaned };
};

const validateDecision = (body) => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some(
      (key) => !["decision", "comment"].includes(key)
    )
  ) {
    throw new ApiError(400, "Invalid approval request");
  }

  if (!["approved", "rejected"].includes(body.decision)) {
    throw new ApiError(400, "Invalid approval decision");
  }

  const comment = body.comment ?? "";

  if (typeof comment !== "string" || comment.length > 1000) {
    throw new ApiError(400, "Invalid review comment");
  }

  if (body.decision === "rejected" && !comment.trim()) {
    throw new ApiError(400, "Rejection reason is required");
  }

  return {
    decision: body.decision,
    comment: comment.trim(),
  };
};

const validateProgress = (body) => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some(
      (key) => !["templateId", "progressPct", "comment"].includes(key)
    )
  ) {
    throw new ApiError(400, "Invalid progress data");
  }

  if (
    typeof body.templateId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(body.templateId)
  ) {
    throw new ApiError(400, "Invalid goal template ID");
  }

  if (
    typeof body.progressPct !== "number" ||
    !Number.isFinite(body.progressPct) ||
    body.progressPct < 0 ||
    body.progressPct > 100
  ) {
    throw new ApiError(400, "Progress must be between 0 and 100");
  }

  if (!Number.isInteger(body.progressPct * 100)) {
    throw new ApiError(
      400,
      "Progress supports up to two decimal places"
    );
  }

  const comment = body.comment ?? "";

  if (typeof comment !== "string" || comment.length > 1000) {
    throw new ApiError(400, "Invalid progress comment");
  }

  return {
    templateId: body.templateId.toLowerCase(),
    progressPct: body.progressPct,
    comment: comment.trim(),
  };
};

const validateListQuery = (query) => {
  if (query.employee && !mongoose.isValidObjectId(query.employee)) throw new ApiError(400, "Invalid employee ID");
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new ApiError(400, "Invalid pagination");
  }

  if (query.type && !TYPES.includes(query.type)) {
    throw new ApiError(400, "Invalid goal type");
  }

  if (query.status && !STATUSES.includes(query.status)) {
    throw new ApiError(400, "Invalid goal status");
  }

  if (query.period) {
    if (!query.type) {
      throw new ApiError(
        400,
        "Specify goal type when filtering by period"
      );
    }

    validatePeriod(query.type, query.period);
  }

  return {
    page,
    limit,
    type: query.type || null,
    status: query.status || null,
    period: query.period || null,
    employee: query.employee || null,
  };
};

module.exports = {
  validateSelection,
  validateDecision,
  validateProgress,
  validateListQuery,
};
