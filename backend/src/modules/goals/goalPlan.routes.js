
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

const controller = require("./goalPlan.controller");

const router = express.Router();

router.use(verifyAuth);

// Employee submissions and personal goals
router.post(
  "/",
  authorize("employee"),
  asyncHandler(controller.submitPlan)
);

router.get(
  "/me",
  authorize("employee", "admin", "superadmin"),
  asyncHandler(controller.getMyPlans)
);

// HR/CEO approval queue
router.get(
  "/",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getAllPlans)
);

// HR/CEO review
router.patch(
  "/:id/decision",
  authorize("admin", "superadmin"),
  asyncHandler(controller.reviewPlan)
);

// Employee goal progress
router.patch(
  "/:id/progress",
  authorize("employee"),
  asyncHandler(controller.updateProgress)
);

// Detail endpoint — ownership checked by service
router.get(
  "/:id",
  asyncHandler(controller.getPlanById)
);

module.exports = router;
