
const express = require("express");
const authorize = require("../../middlewares/authorize.middleware");
const asyncHandler = require("../../utils/asyncHandler");
const uploadCSV = require("../../middlewares/upload.middleware");

const controller = require("./employee.management.controller");

const router = express.Router();

// Authentication is inherited from the parent employee router.
router.use(authorize("admin", "superadmin"));

router.post(
  "/",
  asyncHandler(controller.createEmployee)
);

router.patch(
  "/:id",
  asyncHandler(controller.updateEmployee)
);

router.patch(
  "/:id/status",
  asyncHandler(controller.updateEmployeeStatus)
);

router.post(
  "/:id/invite-link",
  asyncHandler(controller.generateInviteLink)
);

router.post(
  "/import/preview",
  uploadCSV,
  asyncHandler(controller.previewCSV)
);

router.post(
  "/import",
  uploadCSV,
  asyncHandler(controller.importCSV)
);

module.exports = router;
