
const employeeService = require("./employee.service");
const {
  parseListQuery,
  validateWorkspaceGid,
} = require("./employee.validation");

const getEmployees = async (req, res) => {
  const filters = parseListQuery(req.query);
  const result = await employeeService.getEmployees(filters);

  res.status(200).json({
    success: true,
    data: result,
  });
};

const getEmployeeById = async (req, res) => {
  const employee = await employeeService.getEmployeeById(
    req.params.id
  );

  res.status(200).json({
    success: true,
    data: { employee },
  });
};

const getMyProfile = async (req, res) => {
  const employee = await employeeService.getMyProfile(
    req.user._id
  );

  res.status(200).json({
    success: true,
    data: { employee },
  });
};

const getAsanaWorkspaces = async (req, res) => {
  const workspaces =
    await employeeService.getAsanaWorkspaces();

  res.status(200).json({
    success: true,
    data: { workspaces },
  });
};

const previewAsanaSync = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const workspaceGid = validateWorkspaceGid(
    req.params.workspaceGid
  );

  const result =
    await employeeService.previewAsanaSync(
      workspaceGid,
      { actor: req.user }
    );

  res.status(200).json({
    success: true,
    data: result,
  });
};

const syncAsanaEmployees = async (req, res) => {
  const workspaceGid = validateWorkspaceGid(
    req.params.workspaceGid
  );

  const result =
    await employeeService.syncAsanaEmployees(
      workspaceGid,
      req.user,
      req.body
    );

  res.status(200).json({
    success: true,
    message: "Asana employee synchronization completed",
    data: result,
  });
};

const importAndSyncAsanaEmployees = async (req, res) => {
  const workspaceGid = validateWorkspaceGid(
    req.params.workspaceGid
  );

  const result =
    await employeeService.importAndSyncAsanaEmployees(
      workspaceGid,
      req.user,
      req.body
    );

  res.status(200).json({
    success: true,
    message: "Asana employees added and synchronized",
    data: result,
  });
};

module.exports = {
  getEmployees,
  getEmployeeById,
  getMyProfile,
  getAsanaWorkspaces,
  previewAsanaSync,
  syncAsanaEmployees,
  importAndSyncAsanaEmployees,
};
