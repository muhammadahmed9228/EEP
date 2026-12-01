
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

const controller = require("./employee.controller");
const managementRoutes = require(
  "./employee.management.routes"
);

const router = express.Router();

// All employee endpoints require authentication
router.use(verifyAuth);

router.use("/manage", managementRoutes);

// Employee's own profile
router.get(
  "/me",
  asyncHandler(controller.getMyProfile)
);

// HR/CEO directory
router.get(
  "/",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getEmployees)
);

// Asana integration (HR/CEO only)
router.get(
  "/asana/workspaces",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getAsanaWorkspaces)
);

router.get(
  "/asana/workspaces/:workspaceGid/preview",
  authorize("admin", "superadmin"),
  asyncHandler(controller.previewAsanaSync)
);

router.post(
  "/asana/workspaces/:workspaceGid/sync",
  authorize("admin", "superadmin"),
  asyncHandler(controller.syncAsanaEmployees)
);

router.post(
  "/asana/workspaces/:workspaceGid/import-sync",
  authorize("admin", "superadmin"),
  asyncHandler(controller.importAndSyncAsanaEmployees)
);

// Individual employee record
router.get(
  "/:id",
  authorize("admin", "superadmin"),
  asyncHandler(controller.getEmployeeById)
);

module.exports = router;
