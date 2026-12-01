const auditService = require("./audit.service");

const getAuditLogs = async (req, res) => {
  const result = await auditService.getLogs(req.query);

  res.status(200).json({
    success: true,
    data: result,
  });
};

module.exports = { getAuditLogs };