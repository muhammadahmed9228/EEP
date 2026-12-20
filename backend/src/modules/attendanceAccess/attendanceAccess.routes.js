const express=require('express');const verifyAuth=require('../../middlewares/auth.middleware');const authorize=require('../../middlewares/authorize.middleware');const asyncHandler=require('../../utils/asyncHandler');const service=require('./attendanceAccess.service');
const router=express.Router();router.use(verifyAuth,authorize('admin','superadmin'));router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.get('/v2/verification/:employeeId', asyncHandler(async (req,res) => res.json({success:true,data:await require('./attendance-v2.service').verification(req.params.employeeId,req.user)})));
router.post('/v2/operations', asyncHandler(async (req,res) => res.json({success:true,data:await require('./attendance-v2.service').create(req.body,req.user)})));
router.get('/',asyncHandler(async(req,res)=>res.json({success:true,data:await service.roster()})));
router.get('/history',asyncHandler(async(req,res)=>res.json({success:true,data:await service.history(req.query)})));
router.get('/external-audit', asyncHandler(async (req, res) => {
  const query = { page: req.query.page || '1', limit: req.query.limit || '20' };
  if (req.query.employeeId) {
    const User = require('../users/user.model');
    const ApiError = require('../../utils/ApiError');
    const { attendanceIdentity, attendanceOwners } = require('../employees/employee.identity');
    const employeeId = require('./attendanceAccess.validation').id(req.query.employeeId);
    const user = await User.findById(employeeId).select('email attendanceIdentityEmail attendanceIdentityReviewedAt attendanceIdentityReviewRequired identityManaged').lean();
    if (!user) throw new ApiError(404, 'Employee not found');
    const identity = attendanceIdentity(user);
    if (identity.status !== 'linked' || await User.countDocuments(attendanceOwners(identity.email)) !== 1) {
      throw new ApiError(422, 'Review the attendance identity before requesting external audit history');
    }
    query.email = identity.email;
  }
  const result = await require('../../integrations/attendance/attendance-management.client').request('GET', '/audit', undefined, query);
  res.json({ success: true, data: { records: result.data, pagination: result.pagination } });
}));
router.post('/operations',asyncHandler(async(req,res)=>res.json({success:true,data:await service.createManual(req.body,req.user)})));
router.post('/bulk',asyncHandler(async(req,res)=>res.json({success:true,data:await service.bulk(req.body,req.user)})));
router.post('/operations/:id/retry',asyncHandler(async(req,res)=>res.json({success:true,data:await service.execute(req.params.id,req.user)})));
module.exports=router;
