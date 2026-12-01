
const ApiError = require("../../utils/ApiError");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EDITABLE_FIELDS = [
  "name",
  "employeeId",
  "department",
  "designation",
  "joiningDate",
  "workSchedule",
];

const cleanEmployee = (input, partial = false) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Invalid employee data");
  }

  const allowed = partial
    ? EDITABLE_FIELDS
    : [...EDITABLE_FIELDS, "email"];

  const unknown = Object.keys(input).filter(
    (key) => !allowed.includes(key)
  );

  if (unknown.length) {
    throw new ApiError(
      400,
      `Unsupported fields: ${unknown.join(", ")}`
    );
  }

  const data = {};

  for (const field of allowed) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) {
      continue;
    }

    const value = input[field];

    if (field === "joiningDate") {
      if (value === "" || value === null) {
        data.joiningDate = null;
      } else if (
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value
      ) {
        data.joiningDate = new Date(`${value}T00:00:00.000Z`);
      } else {
        throw new ApiError(400, "Invalid joiningDate. Use YYYY-MM-DD");
      }
      continue;
    }

    if (value !== null && typeof value !== "string") {
      throw new ApiError(400, `${field} must be a string`);
    }

    const normalized = (value || "").trim();

    if (normalized.length > 150) {
      throw new ApiError(400, `${field} is too long`);
    }

    if (field === "name" && !normalized) {
      throw new ApiError(400, "Employee name is required");
    }

    if (field === "email") {
      const email = normalized.toLowerCase();

      if (!EMAIL_REGEX.test(email)) {
        throw new ApiError(400, "Valid email is required");
      }

      data.email = email;
    } else if (field === "employeeId") {
      data.employeeId = normalized || undefined;
    } else {
      data[field] = normalized || null;
    }
  }

  if (!partial && (!data.name || !data.email)) {
    throw new ApiError(400, "Name and email are required");
  }

  if (partial && !Object.keys(data).length) {
    throw new ApiError(400, "No fields provided");
  }

  return data;
};

module.exports = { cleanEmployee };
