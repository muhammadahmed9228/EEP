
const service = require("./attendance.service");

const respond = (res, data, status = 200) =>
  res.status(status).json({
    success: true,
    data,
  });

const getMine = async (req, res) =>
  respond(res, await service.getMyAttendance(
    req.user, req.query.month
  ));

const getEmployee = async (req, res) =>
  respond(res, await service.listRecords(
    req.params.employeeId, req.query.month
  ));

const createRecord = async (req, res) =>
  respond(
    res,
    { record: await service.createAttendance(req.body, req.user) },
    201
  );

const updateRecord = async (req, res) =>
  respond(res, {
    record: await service.updateAttendance(
      req.params.id, req.body, req.user
    ),
  });

const requestCorrection = async (req, res) =>
  respond(
    res,
    {
      correction: await service.requestCorrection(
        req.params.id, req.body, req.user
      ),
    },
    201
  );

const getCorrections = async (req, res) =>
  respond(
    res,
    await service.getCorrections(req.query, req.user)
  );

const reviewCorrection = async (req, res) =>
  respond(res, {
    correction: await service.reviewCorrection(
      req.params.id, req.body, req.user
    ),
  });

module.exports = {
  getMine,
  getEmployee,
  createRecord,
  updateRecord,
  requestCorrection,
  getCorrections,
  reviewCorrection,
};
