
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
const identity = require('./employee.identity.service');

// All employee endpoints require authentication
router.use(verifyAuth);

router.use("/manage", managementRoutes);
router.get('/:id/identity', authorize('admin', 'superadmin'), asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await identity.getIdentity(req.params.id, req.user) });
}));
router.get('/:id/identity/attendance', authorize('admin', 'superadmin'), asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await identity.getAttendanceAccess(req.params.id, req.user) });
}));
router.patch('/:id/identity', authorize('admin', 'superadmin'), asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await identity.updateIdentity(req.params.id, req.user, req.body) });
}));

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
