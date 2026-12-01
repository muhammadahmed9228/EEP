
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

const controller = require("./asanaStats.controller");

const router = express.Router();

router.use(verifyAuth);

// All authenticated users: own task statistics
router.get(
  "/me",
  asyncHandler(controller.getMyStats)
);

// HR/CEO: employee task statistics
router.get(
  "/employees/:employeeId",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getEmployeeStats)
);

// HR/CEO only — workspace user explorer
router.get(
  "/asana-users",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getAsanaUsers)
);

router.get(
  "/asana-users/:asanaUserGid",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getAsanaUserStats)
);

module.exports = router;
