const ApiError = require("./ApiError");

const handleDatabaseError = (error) => {
  if (error.code === 11000) {
    return new ApiError(
      409,
      "Employee email or employee ID already exists"
    );
  }

  return error;
};

module.exports = handleDatabaseError;