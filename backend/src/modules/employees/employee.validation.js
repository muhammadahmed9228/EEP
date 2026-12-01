
const ApiError = require("../../utils/ApiError");

const parseListQuery = (query) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 10);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new ApiError(400, "Invalid pagination values");
  }

  const allowedRoles = [
    "superadmin",
    "admin",
    "employee",
  ];

  const allowedStatuses = ["active", "inactive"];

  if (query.role && !allowedRoles.includes(query.role)) {
    throw new ApiError(400, "Invalid role filter");
  }

  if (
    query.status &&
    !allowedStatuses.includes(query.status)
  ) {
    throw new ApiError(400, "Invalid status filter");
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
    role: query.role || null,
    status: query.status || null,
  };
};

const validateWorkspaceGid = (gid) => {
  if (
    typeof gid !== "string" ||
    !/^\d+$/.test(gid)
  ) {
    throw new ApiError(400, "Invalid Asana workspace GID");
  }

  return gid;
};

module.exports = {
  parseListQuery,
  validateWorkspaceGid,
};
