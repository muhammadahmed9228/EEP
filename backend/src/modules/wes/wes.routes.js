
const express = require("express");

const verifyAuth = require(
  "../../middlewares/auth.middleware"
);

const authorize = require(
  "../../middlewares/authorize.middleware"
);

const asyncHandler = require(
  "../../utils/asyncHandler"
);

const controller = require("./wes.controller");

const router = express.Router();

router.use(verifyAuth);

// Own WES — all authenticated users
router.get(
  "/me",
  asyncHandler(controller.getMyWes)
);

// Employee WES — HR/CEO
router.get(
  "/employees/:employeeId",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getEmployeeWes)
);

module.exports = router;
