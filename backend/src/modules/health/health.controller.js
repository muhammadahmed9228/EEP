
const healthService = require("./health.service");

const checkHealth = (req, res) => {
  const health = healthService.getHealthStatus();

  const statusCode =
    health.status === "healthy" ? 200 : 503;

  res.status(statusCode).json({
    success: statusCode === 200,
    data: health,
  });
};

module.exports = {
  checkHealth,
};
