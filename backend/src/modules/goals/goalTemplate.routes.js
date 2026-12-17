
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

const controller = require("./goalTemplate.controller");

const router = express.Router();

router.use(verifyAuth);

// All authenticated users can browse permitted goals.
router.get(
  "/",
  asyncHandler(controller.getGoals)
);

router.get(
  "/:id",
  asyncHandler(controller.getGoalById)
);

// HR and CEO can manage library templates.
router.post(
  "/",
  authorize("admin", "superadmin"),
  asyncHandler(controller.createGoal)
);

router.patch(
  "/:id",
  authorize("admin", "superadmin"),
  asyncHandler(controller.updateGoal)
);

router.patch(
  "/:id/status",
  authorize("admin", "superadmin"),
  asyncHandler(controller.updateGoalStatus)
);

router.delete("/:id", authorize("admin", "superadmin"), asyncHandler(controller.deleteGoal));

module.exports = router;
