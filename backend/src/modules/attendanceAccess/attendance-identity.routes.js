const router = require('express').Router();
const auth = require('../../middlewares/auth.middleware');
const asyncHandler = require('../../utils/asyncHandler');
const service = require('./attendance-v2.service');
router.use(auth, (req,res,next) => { res.set('Cache-Control','no-store'); next(); });
router.get('/me', asyncHandler(async(req,res) => res.json({success:true,data:await service.own(req.user)})));
router.post('/me/proof', asyncHandler(async(req,res) => res.json({success:true,data:await service.own(req.user,req.body)})));
module.exports = router;
