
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

const controller = require("./attendance.controller");
const router = express.Router();

router.use(verifyAuth);

// Employee's own records
router.get(
  "/me",
  asyncHandler(controller.getMine)
);

// Employee submits a correction request
router.post(
  "/:id/corrections",
  authorize("employee"),
  asyncHandler(controller.requestCorrection)
);

// Employee sees own requests;
// HR/CEO see all requests
router.get(
  "/corrections",
  asyncHandler(controller.getCorrections)
);

// HR / CEO management
router.get(
  "/employees/:employeeId",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getEmployee)
);

router.post(
  "/",
  authorize("admin", "superadmin"),
  asyncHandler(controller.createRecord)
);

router.patch(
  "/:id",
  authorize("admin", "superadmin"),
  asyncHandler(controller.updateRecord)
);

router.patch(
  "/corrections/:id/decision",
  authorize("admin", "superadmin"),
  asyncHandler(controller.reviewCorrection)
);

module.exports = router;
