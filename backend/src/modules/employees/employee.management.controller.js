
const service = require("./employee.management.service");
const importService = require("./employee.import.service");

const createEmployee = async (req, res) => {
  const employee = await service.createEmployee(
    req.body,
    req.user
  );

  res.status(201).json({
    success: true,
    message: "Employee created successfully",
    data: { employee },
  });
};

const updateEmployee = async (req, res) => {
  const employee = await service.updateEmployee(
    req.params.id,
    req.body,
    req.user
  );

  res.status(200).json({
    success: true,
    message: "Employee updated successfully",
    data: { employee },
  });
};

const updateEmployeeStatus = async (req, res) => {
  const employee = await service.updateStatus(
    req.params.id,
    req.body?.status,
    req.user
  );

  const attendanceSync = employee.attendanceOperationId ? { id: employee.attendanceOperationId, state: "pending", message: "Attendance deactivation is queued; review its outcome in Attendance Access history." } : null;
  res.status(200).json({ success: true, message: "Employee status updated", data: { employee, attendanceSync } });
  if (employee.attendanceOperationId) {
    // The transaction already stored the operation. A process interruption leaves it pending for retry.
    setImmediate(() => { require("../attendanceAccess/attendanceAccess.service").execute(employee.attendanceOperationId, req.user).catch(() => {}); });
  }
};

const previewCSV = async (req, res) => {
  const result = await importService.previewImport(
    req.file?.buffer
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

const importCSV = async (req, res) => {
  const result = await importService.importEmployees(
    req.file?.buffer,
    req.user
  );

  res.status(201).json({
    success: true,
    message: "CSV import completed",
    data: result,
  });
};

const generateInviteLink = async (req, res) => {
  const result = await service.generateInviteLink(
    req.params.id,
    req.user
  );

  res.status(200).json({
    success: true,
    message: "Invite link generated",
    data: result,
  });
};

module.exports = {
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  generateInviteLink,
  previewCSV,
  importCSV,
};
