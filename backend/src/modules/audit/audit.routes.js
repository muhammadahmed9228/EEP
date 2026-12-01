const express = require("express");

const verifyAuth = require(
  "../../middlewares/auth.middleware"
);
const authorize = require(
  "../../middlewares/authorize.middleware"
);
const asyncHandler = require("../../utils/asyncHandler");

const controller = require("./audit.controller");

const router = express.Router();

router.use(verifyAuth);
router.use(authorize("admin", "superadmin"));

router.get(
  "/",
  asyncHandler(controller.getAuditLogs)
);

module.exports = router;