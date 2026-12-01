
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

const controller = require("./asanaOAuth.controller");

const router = express.Router();

// Status — any authenticated user can check.
router.get(
  "/status",
  verifyAuth,
  asyncHandler(controller.status)
);

// Connect — admin/superadmin only.
router.get(
  "/connect",
  verifyAuth,
  authorize("admin", "superadmin"),
  asyncHandler(controller.connect)
);

// Callback — Asana redirects here (no auth cookie,
// so this is unauthenticated but protected by state).
router.get(
  "/callback",
  asyncHandler(controller.callback)
);

// Disconnect — admin/superadmin only.
router.post(
  "/disconnect",
  verifyAuth,
  authorize("admin", "superadmin"),
  asyncHandler(controller.disconnect)
);

module.exports = router;
