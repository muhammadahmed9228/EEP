
const ApiError = require("../../utils/ApiError");

const FIELDS = {
  title: 150,
  description: 2000,
  kpi: 150,
  target: 200,
  category: 100,
};

const REQUIRED = ["title", "kpi", "target"];

const validateGoal = (input, partial = false) => {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new ApiError(400, "Invalid goal data");
  }

  const allowed = [...Object.keys(FIELDS), "type"];

  const unknown = Object.keys(input).filter(
    (field) => !allowed.includes(field)
  );

  if (unknown.length) {
    throw new ApiError(
      400,
      `Unsupported fields: ${unknown.join(", ")}`
    );
  }

  const data = {};

  for (const [field, maxLength] of Object.entries(FIELDS)) {
    if (!(field in input)) continue;

    if (typeof input[field] !== "string") {
      throw new ApiError(400, `${field} must be a string`);
    }

    const value = input[field].trim();

    if (value.length > maxLength) {
      throw new ApiError(400, `${field} is too long`);
    }

    if (REQUIRED.includes(field) && !value) {
      throw new ApiError(400, `${field} is required`);
    }

    data[field] = value;
  }

  if ("type" in input) {
    if (!["monthly", "quarterly"].includes(input.type)) {
      throw new ApiError(400, "Invalid goal type");
    }

    data.type = input.type;
  }

  if (!partial) {
    for (const field of [...REQUIRED, "type"]) {
      if (!data[field]) {
        throw new ApiError(400, `${field} is required`);
      }
    }
  }

  if (partial && !Object.keys(data).length) {
    throw new ApiError(400, "No fields provided");
  }

  return data;
};

const validateGoalQuery = (query, isAdmin) => {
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

  if (
    query.type &&
    !["monthly", "quarterly"].includes(query.type)
  ) {
    throw new ApiError(400, "Invalid goal type");
  }

  if (
    query.status &&
    !["active", "archived"].includes(query.status)
  ) {
    throw new ApiError(400, "Invalid goal status");
  }

  if (!isAdmin && query.status === "archived") {
    throw new ApiError(403, "Access denied");
  }

  const search =
    typeof query.search === "string"
      ? query.search.trim()
      : "";

  if (search.length > 100) {
    throw new ApiError(400, "Search is too long");
  }

  return {
    page,
    limit,
    search,
    type: query.type || null,
    status: isAdmin
      ? query.status || null
      : "active",
  };
};

module.exports = {
  validateGoal,
  validateGoalQuery,
};
