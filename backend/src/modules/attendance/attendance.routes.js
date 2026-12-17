const express = require('express');
const verifyAuth = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const asyncHandler = require('../../utils/asyncHandler');
const controller = require('./attendance.controller');
const router = express.Router();
router.use(verifyAuth);
router.use((req,res,next)=>{ res.set('Cache-Control','no-store'); next(); });
router.get('/me',asyncHandler(controller.mine));
router.get('/employees/:employeeId',authorize('admin','superadmin'),asyncHandler(controller.employee));
router.get('/daily',authorize('admin','superadmin'),asyncHandler(controller.daily));
router.get('/overview',authorize('admin','superadmin'),asyncHandler(controller.daily));
router.get('/reports',authorize('admin','superadmin'),asyncHandler(controller.report));
router.get('/reports/export',authorize('admin','superadmin'),asyncHandler(controller.export));
// Legacy write routes are intentionally absent. Existing documents remain untouched.
module.exports = router;
