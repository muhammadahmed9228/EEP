
const mongoose = require("mongoose");
const User = require("../users/user.model");
const {
  Attendance,
  AttendanceCorrection,
} = require("./attendance.model");
const ApiError = require("../../utils/ApiError");
const auditService = require("../audit/audit.service");

const {
  validateMonth,
  validateId,
  validateAttendance,
  validateCorrection,
  validateReview,
  validateTimes,
} = require("./attendance.validation");

const adminRoles = ["admin", "superadmin"];

const runTransaction = async (fn) => {
  try {
    return await mongoose.connection.transaction(fn);
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(
        409,
        "An attendance record or pending correction already exists"
      );
    }
    throw err;
  }
};

const recordDTO = (r) => ({
  id: r._id.toString(),
  employee: r.employee,
  date: r.date,
  checkIn: r.checkIn,
  checkOut: r.checkOut,
  hoursWorked: r.hoursWorked,
  lateStatus: r.lateStatus,
  source: r.source,
  updatedAt: r.updatedAt,
});

const correctionDTO = (c) => ({
  id: c._id.toString(),
  attendance: c.attendance,
  employee: c.employee,
  date: c.date,
  proposedCheckIn: c.proposedCheckIn,
  proposedCheckOut: c.proposedCheckOut,
  reason: c.reason,
  status: c.status,
  reviewComment: c.reviewComment,
  reviewedBy: c.reviewedBy,
  reviewedAt: c.reviewedAt,
  createdAt: c.createdAt,
});

const audit = async (actor, action, target, model, changes, session) =>
  auditService.createLog({
    actor,
    action,
    targetId: target,
    targetModel: model,
    changes,
    session,
  });

const assertEmployee = async (employeeId, session) => {
  const employee = await User.findById(employeeId)
    .session(session);

  if (!employee || employee.status !== "active") {
    throw new ApiError(404, "Active employee not found");
  }
};

const calculateSummary = (records) => ({
  presentDays: records.length,
  lateDays: records.filter(r => r.lateStatus === "late").length,
  onTimeDays: records.filter(r => r.lateStatus === "on_time").length,
  unknownLateDays: records.filter(r => r.lateStatus === "unknown").length,
  incompleteDays: records.filter(r => !r.checkOut).length,
  totalHours: Math.round(
    records.reduce((sum, r) => sum + r.hoursWorked, 0) * 100
  ) / 100,
});

const listRecords = async (employeeId, month) => {
  validateId(employeeId);
  validateMonth(month);

  const records = await Attendance.find({
    employee: employeeId,
    date: { $regex: `^${month}-` },
  })
    .sort({ date: -1 })
    .lean();

  return {
    month,
    records: records.map(recordDTO),
    summary: calculateSummary(records),
  };
};

const getMyAttendance = (actor, month) =>
  listRecords(actor._id, month);

const createAttendance = async (payload, actor) => {
  const data = validateAttendance(payload);

  return runTransaction(async (session) => {
    await assertEmployee(data.employeeId, session);

    const [record] = await Attendance.create(
      [{
        employee: data.employeeId,
        date: data.date,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        hoursWorked: data.hoursWorked,
        lateStatus: data.lateStatus,
        source: "hr_manual",
        updatedBy: actor._id,
      }],
      { session }
    );

    await audit(
      actor, "ATTENDANCE_CREATED",
      record._id, "Attendance",
      [
        { field: "date", oldValue: null, newValue: record.date },
        { field: "checkIn", oldValue: null, newValue: record.checkIn },
        { field: "checkOut", oldValue: null, newValue: record.checkOut },
        { field: "lateStatus", oldValue: null, newValue: record.lateStatus },
      ],
      session
    );

    return recordDTO(record);
  });
};

const updateAttendance = async (id, payload, actor) => {
  validateId(id);

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    Object.keys(payload).some(k =>
      !["checkIn", "checkOut", "lateStatus"].includes(k)
    ) ||
    Object.keys(payload).length === 0
  ) {
    throw new ApiError(400, "Invalid attendance update");
  }

  return runTransaction(async (session) => {
    const record = await Attendance.findById(id).session(session);
    if (!record) throw new ApiError(404, "Record not found");

    const pending = await AttendanceCorrection.exists({
      attendance: record._id,
      status: "pending",
    }).session(session);

    if (pending) {
      throw new ApiError(
        409,
        "Review the pending correction before editing this record"
      );
    }

    const old = {
      checkIn: record.checkIn,
      checkOut: record.checkOut,
      lateStatus: record.lateStatus,
    };

    if ("checkIn" in payload || "checkOut" in payload) {
      const times = validateTimes({
        checkIn: payload.checkIn ?? record.checkIn.toISOString(),
        checkOut: "checkOut" in payload
          ? payload.checkOut
          : record.checkOut?.toISOString() ?? null,
      });

      record.checkIn = times.checkIn;
      record.checkOut = times.checkOut;
      record.hoursWorked = times.hoursWorked;
    }

    if ("lateStatus" in payload) {
      if (!["unknown", "on_time", "late"].includes(payload.lateStatus)) {
        throw new ApiError(400, "Invalid late status");
      }
      record.lateStatus = payload.lateStatus;
    }

    const changes = ["checkIn", "checkOut", "lateStatus"]
      .filter(k => String(old[k]) !== String(record[k]))
      .map(k => ({
        field: k,
        oldValue: old[k],
        newValue: record[k],
      }));

    if (changes.length) {
      record.updatedBy = actor._id;
      await record.save({ session });

      await audit(
        actor, "ATTENDANCE_UPDATED",
        record._id, "Attendance",
        changes, session
      );
    }

    return recordDTO(record);
  });
};

const requestCorrection = async (attendanceId, payload, actor) => {
  validateId(attendanceId);
  const proposed = validateCorrection(payload);

  return runTransaction(async (session) => {
    const record = await Attendance.findById(attendanceId)
      .session(session);

    if (!record) throw new ApiError(404, "Record not found");

    if (!record.employee.equals(actor._id)) {
      throw new ApiError(403, "Access denied");
    }

    const [correction] = await AttendanceCorrection.create(
      [{
        attendance: record._id,
        employee: actor._id,
        date: record.date,
        baseUpdatedAt: record.updatedAt,
        ...proposed,
      }],
      { session }
    );

    await audit(
      actor, "ATTENDANCE_CORRECTION_REQUESTED",
      correction._id, "AttendanceCorrection",
      [
        {
          field: "checkIn",
          oldValue: record.checkIn,
          newValue: proposed.proposedCheckIn,
        },
        {
          field: "checkOut",
          oldValue: record.checkOut,
          newValue: proposed.proposedCheckOut,
        },
      ],
      session
    );

    return correctionDTO(correction);
  });
};

const getCorrections = async (query, actor) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);

  if (
    !Number.isInteger(page) || page < 1 ||
    !Number.isInteger(limit) || limit < 1 || limit > 100
  ) {
    throw new ApiError(400, "Invalid pagination");
  }

  if (
    query.status &&
    !["pending", "approved", "rejected"].includes(query.status)
  ) {
    throw new ApiError(400, "Invalid status");
  }

  const criteria = {
    ...(query.status ? { status: query.status } : {}),
  };

  if (!adminRoles.includes(actor.role)) {
    criteria.employee = actor._id;
  }

  const [corrections, total] = await Promise.all([
    AttendanceCorrection.find(criteria)
      .populate("employee", "name email employeeId")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AttendanceCorrection.countDocuments(criteria),
  ]);

  return {
    corrections: corrections.map(correctionDTO),
    pagination: {
      page, limit, total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const reviewCorrection = async (id, payload, actor) => {
  validateId(id);
  const review = validateReview(payload);

  return runTransaction(async (session) => {
    const correction = await AttendanceCorrection.findById(id)
      .session(session);

    if (!correction) {
      throw new ApiError(404, "Correction not found");
    }

    if (correction.status !== "pending") {
      throw new ApiError(409, "Correction already reviewed");
    }

    const record = await Attendance.findById(
      correction.attendance
    ).session(session);

    if (!record) {
      throw new ApiError(404, "Attendance record not found");
    }

    if (review.decision === "approved") {
      if (
        record.updatedAt.getTime() !==
        correction.baseUpdatedAt.getTime()
      ) {
        throw new ApiError(
          409,
          "Attendance has changed. Reject this outdated request and ask for a new one."
        );
      }

      const times = validateTimes({
        checkIn: correction.proposedCheckIn.toISOString(),
        checkOut: correction.proposedCheckOut?.toISOString() ?? null,
      });

      const oldCheckIn = record.checkIn;
      const oldCheckOut = record.checkOut;
      const oldLateStatus = record.lateStatus;

      record.checkIn = times.checkIn;
      record.checkOut = times.checkOut;
      record.hoursWorked = times.hoursWorked;

      if (review.lateStatus !== undefined) {
        record.lateStatus = review.lateStatus;
      }

      record.updatedBy = actor._id;
      await record.save({ session });

      await audit(
        actor, "ATTENDANCE_UPDATED",
        record._id, "Attendance",
        [
          { field: "checkIn", oldValue: oldCheckIn, newValue: record.checkIn },
          { field: "checkOut", oldValue: oldCheckOut, newValue: record.checkOut },
          {
            field: "lateStatus",
            oldValue: oldLateStatus,
            newValue: record.lateStatus,
          },
        ],
        session
      );
    }

    correction.status = review.decision;
    correction.reviewComment = review.comment;
    correction.reviewedBy = actor._id;
    correction.reviewedAt = new Date();

    await correction.save({ session });

    await audit(
      actor,
      review.decision === "approved"
        ? "ATTENDANCE_CORRECTION_APPROVED"
        : "ATTENDANCE_CORRECTION_REJECTED",
      correction._id, "AttendanceCorrection",
      [{
        field: "status",
        oldValue: "pending",
        newValue: review.decision,
      }],
      session
    );

    return correctionDTO(correction);
  });
};

module.exports = {
  getMyAttendance,
  listRecords,
  createAttendance,
  updateAttendance,
  requestCorrection,
  getCorrections,
  reviewCorrection,
};
