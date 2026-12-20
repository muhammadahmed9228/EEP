
const mongoose = require("mongoose");
const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");
const auditService = require("../audit/audit.service");
const handleDatabaseError = require("../../utils/databaseError");

const {
  cleanEmployee,
} = require("./employee.management.validation");
const attendanceAccess = require("../attendanceAccess/attendanceAccess.service");
const { generateInviteToken } = require("../../utils/password");
const { enabled } = require('./employee.identity');

const toDTO = (user) => ({
  id: user._id.toString(),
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
  asanaLastSyncedAt: user.asanaLastSyncedAt || null,
});

const findTarget = async (
  id,
  actor,
  session,
  { allowSelfSuperadmin = false, allowAnySuperadmin = false } = {}
) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid employee ID");
  }

  const user = await User.findById(id)
    .select("+sessionVersion")
    .session(session);

  if (!user) {
    throw new ApiError(404, "Employee not found");
  }

  if (user.role === "superadmin") {
    const isSelf =
      allowSelfSuperadmin && user._id.equals(actor._id);
    const isSuperadminActor =
      allowAnySuperadmin && actor.role === "superadmin";
    if (!isSelf && !isSuperadminActor) {
      throw new ApiError(403, "Cannot modify CEO account");
    }
  }

  if (
    actor.role !== "superadmin" &&
    user.role !== "employee"
  ) {
    throw new ApiError(403, "Cannot manage this account");
  }

  return user;
};

const checkDuplicates = async (
  data,
  session,
  excludedId = null
) => {
  const conditions = [];

  if (data.email) {
    conditions.push({ email: data.email });
  }

  if (data.employeeId) {
    conditions.push({ employeeId: data.employeeId });
  }

  if (!conditions.length) return;

  const query = { $or: conditions };

  if (excludedId) {
    query._id = { $ne: excludedId };
  }

  const existing = await User.exists(query)
    .session(session);

  if (existing) {
    throw new ApiError(
      409,
      "Employee email or ID already exists"
    );
  }
};

const normalizeValue = (value) => {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return value ?? null;
};

const createEmployee = async (payload, actor) => {
  const data = cleanEmployee(payload);

  try {
    const employee = await mongoose.connection.transaction(
      async (session) => {
        await checkDuplicates(data, session);

        const [user] = await User.create(
          [{
            ...data,
            identityManaged: enabled(),
            role: "employee",
            status: "active",
          }],
          { session }
        );

        await auditService.createLog({
          actor,
          action: "EMPLOYEE_CREATED",
          targetId: user._id,
          changes: Object.entries(data).map(
            ([field, value]) => ({
              field,
              oldValue: null,
              newValue: normalizeValue(value),
            })
          ),
          session,
        });

        return toDTO(user);
      }
    );

    return employee;
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

const updateEmployee = async (id, payload, actor) => {
  const data = cleanEmployee(payload, true);

  try {
    return await mongoose.connection.transaction(
      async (session) => {
        const user = await findTarget(id, actor, session, {
          allowSelfSuperadmin: true,
        });

        await checkDuplicates(data, session, user._id);

        const changes = [];

        for (const [field, value] of Object.entries(data)) {
          const oldValue = normalizeValue(user[field]);
          const newValue = normalizeValue(value);

          if (oldValue !== newValue) {
            changes.push({
              field,
              oldValue,
              newValue,
            });

            user[field] = value;
          }
        }

        if (!changes.length) {
          return toDTO(user);
        }

        await user.save({ session });

        await auditService.createLog({
          actor,
          action: "EMPLOYEE_UPDATED",
          targetId: user._id,
          changes,
          session,
        });

        return toDTO(user);
      }
    );
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

const updateStatus = async (id, status, actor) => {
  if (!["active", "inactive"].includes(status)) {
    throw new ApiError(400, "Invalid account status");
  }

  try {
    return await mongoose.connection.transaction(
      async (session) => {
        const user = await findTarget(id, actor, session, {
          allowSelfSuperadmin: true,
        });

        if (user._id.equals(actor._id)) {
          throw new ApiError(
            403,
            "Cannot change your own status"
          );
        }

        if (user.status === status) {
          return toDTO(user);
        }

        const previousStatus = user.status;

        user.status = status;
        user.sessionVersion += 1;
        // A departing employee must not retain a usable password-reset invitation.
        if (status === "inactive") {
          user.inviteTokenHash = null;
          user.inviteTokenExpiresAt = null;
          user.pendingLoginEmail = undefined;
          user.pendingLoginExpiresAt = undefined;
        }

        await user.save({ session });
        const attendanceOperationId = status === "inactive" ? await attendanceAccess.createLifecycle(user, actor, session) : null;

        await auditService.createLog({
          actor,
          action: "EMPLOYEE_STATUS_CHANGED",
          targetId: user._id,
          changes: [
            {
              field: "status",
              oldValue: previousStatus,
              newValue: status,
            },
          ],
          session,
        });

        return { ...toDTO(user), attendanceOperationId };
      }
    );
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

// Allow a full week for employees to receive their invitation and set a password.
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const generateInviteLink = async (id, actor) => {
  try {
    return await mongoose.connection.transaction(
      async (session) => {
        const user = await findTarget(id, actor, session, {
          allowAnySuperadmin: true,
        });

        if (user.status !== "active") {
          throw new ApiError(
            409,
            "Cannot generate invite link for an inactive employee"
          );
        }

        if (user.eepAccessApproved === false) throw new ApiError(409, 'Approve EEP access in Linked accounts before generating an invitation');

        const { rawToken, tokenHash } = generateInviteToken();
        const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

        user.inviteTokenHash = tokenHash;
        user.inviteTokenExpiresAt = expiresAt;
        await user.save({ session });

        await auditService.createLog({
          actor,
          action: "EMPLOYEE_UPDATED",
          targetId: user._id,
          metadata: {
            event: "INVITE_LINK_GENERATED",
            expiresAt: expiresAt.toISOString(),
          },
          session,
        });

        const clientUrl =
          process.env.CLIENT_URL?.split(",")[0]?.trim() ||
          "http://localhost:5173";

        return {
          inviteUrl: `${clientUrl}/set-password?token=${rawToken}`,
          expiresAt: expiresAt.toISOString(),
          employee: {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
          },
        };
      }
    );
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

module.exports = {
  createEmployee,
  updateEmployee,
  updateStatus,
  generateInviteLink,
};
