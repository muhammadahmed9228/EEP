
const mongoose = require("mongoose");
const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");
const accessState = require("./employee.access");

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toEmployeeDTO = (user) => ({
  ...accessState(user),
  id: user._id.toString(),
  identityRevision: user.identityRevision || 0,
  employeeId: user.employeeId || null,
  name: user.name,
  email: user.email,
  picture: user.picture || null,
  department: user.department || null,
  designation: user.designation || null,
  joiningDate: user.joiningDate || null,
  workSchedule: user.workSchedule || null,
  role: user.role,
  status: user.status,
  asanaUserGid: user.asanaUserGid || null,
  asanaAccountType: user.asanaAccountType || null,
  asanaSyncStatus: user.asanaSyncStatus || null,
  asanaWorkspaceGid: user.asanaWorkspaceGid || null,
  asanaLastSyncedAt: user.asanaLastSyncedAt || null,
  createdAt: user.createdAt,
});

const getEmployees = async (filters) => {
  const query = {};

  if (filters.role) query.role = filters.role;
  if (filters.status) query.status = filters.status;

  if (filters.search) {
    const pattern = escapeRegex(filters.search);

    query.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { email: { $regex: pattern, $options: "i" } },
      { employeeId: { $regex: pattern, $options: "i" } },
      { department: { $regex: pattern, $options: "i" } },
    ];
  }

  const skip = (filters.page - 1) * filters.limit;

  const [employees, total] = await Promise.all([
    User.find(query)
      .select("+passwordHash +inviteTokenExpiresAt")
      .sort({ name: 1, _id: 1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),

    User.countDocuments(query),
  ]);

  return {
    employees: employees.map(toEmployeeDTO),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
};

const getEmployeeById = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid employee ID");
  }

  const employee = await User.findById(id).select("+passwordHash +inviteTokenExpiresAt").lean();

  if (!employee) {
    throw new ApiError(404, "Employee not found");
  }

  return toEmployeeDTO(employee);
};

const getMyProfile = async (userId) => {
  return getEmployeeById(userId);
};

const {
  getAsanaWorkspaces,
  previewAsanaSync,
  syncAsanaEmployees,
  importAndSyncAsanaEmployees,
} = require("./employee.asanaSync.service");

module.exports = {
  getEmployees,
  getEmployeeById,
  getMyProfile,
  getAsanaWorkspaces,
  previewAsanaSync,
  syncAsanaEmployees,
  importAndSyncAsanaEmployees,
};
