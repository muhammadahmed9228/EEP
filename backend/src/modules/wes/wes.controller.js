
const service = require("./wes.service");

const getMyWes = async (req, res) => {
  const data = await service.getWes(
    req.user._id,
    req.query.month
  );

  res.status(200).json({
    success: true,
    data,
  });
};

const getEmployeeWes = async (req, res) => {
  const data = await service.getWes(
    req.params.employeeId,
    req.query.month
  );

  res.status(200).json({
    success: true,
    data,
  });
};

module.exports = {
  getMyWes,
  getEmployeeWes,
};
