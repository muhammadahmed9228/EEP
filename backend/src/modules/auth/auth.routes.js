
const express = require("express");

const authController = require("./auth.controller");
const verifyAuth = require("../../middlewares/auth.middleware");
const authorize = require("../../middlewares/authorize.middleware");

const router = express.Router();

router.post("/google", authController.googleLogin);
router.post("/login", authController.passwordLogin);
router.post("/set-password", authController.setPassword);
router.post(
  "/change-password",
  verifyAuth,
  authController.changePassword
);

if (process.env.NODE_ENV === "development" && process.env.DEV_TEST_LOGIN_ENABLED === "true") {
  router.post("/dev-email", authController.devEmailLogin);
}

router.get(
  "/me",
  verifyAuth,
  authController.getCurrentUser
);

router.post(
  "/logout",
  verifyAuth,
  authController.logout
);

// Temporary role-testing endpoint
router.get(
  "/admin-check",
  verifyAuth,
  authorize("admin", "superadmin"),
  authController.checkAdminAccess
);

module.exports = router;
