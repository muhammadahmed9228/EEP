
const mongoose = require("mongoose");

const getHealthStatus = () => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  return {
    status: databaseConnected ? "healthy" : "unhealthy",
    database: databaseConnected
      ? "connected"
      : "disconnected",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  getHealthStatus,
};
