
const mongoose = require("mongoose");
const ApiError = require("../../utils/ApiError");

const validateMonth = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  ) {
    throw new ApiError(400, "Month must be YYYY-MM");
  }

  const year = Number(value.slice(0, 4));

  if (year < 2000 || year > 2100) {
    throw new ApiError(400, "Invalid reporting year");
  }

  return value;
};

const validateEmployeeId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid employee ID");
  }

  return id;
};

module.exports = { validateMonth, validateEmployeeId };
