const service = require('./attendance.service');
const ApiError = require('../../utils/ApiError');
const individualQuery = req => { if (Object.keys(req.query).some(key => key !== 'month') || typeof req.query.month !== 'string') throw new ApiError(400, 'Invalid attendance query'); return req.query.month; };
const respond = (res,data) => res.json({success:true,data});
exports.mine = async (req,res) => respond(res,await service.getMine(req.user,individualQuery(req)));
exports.employee = async (req,res) => respond(res,await service.getEmployee(req.params.employeeId,individualQuery(req)));
exports.daily = async (req,res) => respond(res,await service.daily(req.query));
exports.report = async (req,res) => respond(res,await service.report(req.query));
exports.export = async (req,res) => { const result=await service.report(req.query,true); res.set('Content-Type','text/csv; charset=utf-8'); res.set('Content-Disposition','attachment; filename="attendance-report.csv"'); res.send(service.csv(result.records)); };
