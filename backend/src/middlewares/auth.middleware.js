
const User = require("../modules/users/user.model");
const ApiError = require("../utils/ApiError");
const { approved } = require('../modules/employees/employee.identity');
const {
  COOKIE_NAME,
  verifyAccessToken,
} = require("../utils/token");

const verifyAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
      throw new ApiError(401, "Authentication required");
    }

    let decoded;

    try {
      decoded = verifyAccessToken(token);
    } catch (error) {
      throw new ApiError(
        401,
        "Session expired or invalid"
      );
    }

    const user = await User.findById(decoded.sub)
      .select("+sessionVersion");

    if (!approved(user)) {
      throw new ApiError(401, "Account unavailable");
    }

    if (user.sessionVersion !== decoded.sv) {
      throw new ApiError(401, "Session revoked");
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = verifyAuth;
