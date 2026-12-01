
const service = require("./asanaStats.service");
const explorerService = require(
  "./asanaUserExplorer.service"
);

const getMyStats = async (req, res) => {
  const result = await service.getMyStats(
    req.user,
    req.query.month
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

const getEmployeeStats = async (req, res) => {
  const result = await service.getEmployeeStats(
    req.params.employeeId,
    req.query.month
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};


const getAsanaUsers = async (req, res) => {
  const data = await explorerService.getUsers();

  res.status(200).json({
    success: true,
    data,
  });
};

const getAsanaUserStats = async (req, res) => {
  const data = await explorerService.getUserStats(
    req.params.asanaUserGid,
    req.query.month
  );

  res.status(200).json({
    success: true,
    data,
  });
};

module.exports = {
  getMyStats,
  getEmployeeStats,
  getAsanaUsers,
  getAsanaUserStats
};
