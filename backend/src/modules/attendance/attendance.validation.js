
const mongoose = require("mongoose");
const ApiError = require("../../utils/ApiError");

const validateDate = (date) => {
  if (
  typeof date !== "string" ||
  !/^\d{4}-\d{2}-\d{2}$/.test(date)
) {
  throw new ApiError(400, "Invalid date");
}

  const parsed = new Date(`${date}T00:00:00Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new ApiError(400, "Use a valid YYYY-MM-DD date");
  }

  return date;
};

const validateMonth = (month) => {
  if (
    typeof month !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  ) {
    throw new ApiError(400, "Use YYYY-MM for month");
  }

  return month;
};

const validateId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid ID");
  }
  return id;
};

const validateTimes = ({ checkIn, checkOut }) => {
  if (typeof checkIn !== "string") {
    throw new ApiError(400, "Check-in is required");
  }

  const parseTimestamp = (value) => {
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    ) {
      throw new ApiError(
        400,
        "Use ISO 8601 timestamps with a timezone"
      );
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new ApiError(400, "Invalid timestamp");
    }

    return date;
  };

  const start = parseTimestamp(checkIn);
  const end =
    checkOut === null || checkOut === undefined
      ? null
      : parseTimestamp(checkOut);

  if (end) {
    const duration = end.getTime() - start.getTime();

    if (duration <= 0 || duration > 86400000) {
      throw new ApiError(
        400,
        "Check-out must be after check-in, within 24 hours"
      );
    }
  }

  return {
    checkIn: start,
    checkOut: end,
    hoursWorked: end
      ? Math.round(
          ((end - start) / 3600000) * 100
        ) / 100
      : 0,
  };
};

const validateAttendance = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Invalid attendance data");
  }

  const allowed = [
    "employeeId", "date", "checkIn",
    "checkOut", "lateStatus",
  ];

  if (Object.keys(body).some(k => !allowed.includes(k))) {
    throw new ApiError(400, "Unsupported attendance fields");
  }

  const employeeId = validateId(body.employeeId);
  const date = validateDate(body.date);
  const times = validateTimes(body);

  const lateStatus = body.lateStatus ?? "unknown";

  if (!["unknown", "on_time", "late"].includes(lateStatus)) {
    throw new ApiError(400, "Invalid late status");
  }

  return { employeeId, date, ...times, lateStatus };
};

const validateCorrection = (body) => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some(k =>
      !["proposedCheckIn", "proposedCheckOut", "reason"].includes(k)
    )
  ) {
    throw new ApiError(400, "Invalid correction request");
  }

  const reason = body.reason?.trim();

  if (
    typeof body.reason !== "string" ||
    !reason ||
    reason.length > 1000
  ) {
    throw new ApiError(400, "Correction reason is required");
  }

  const times = validateTimes({
    checkIn: body.proposedCheckIn,
    checkOut: body.proposedCheckOut,
  });

  return {
    proposedCheckIn: times.checkIn,
    proposedCheckOut: times.checkOut,
    reason,
  };
};

const validateReview = (body) => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some(k =>
      !["decision", "comment", "lateStatus"].includes(k)
    )
  ) {
    throw new ApiError(400, "Invalid review");
  }

  if (!["approved", "rejected"].includes(body.decision)) {
    throw new ApiError(400, "Invalid decision");
  }

  const comment = body.comment ?? "";

  if (typeof comment !== "string" || comment.length > 1000) {
    throw new ApiError(400, "Invalid review comment");
  }

  if (body.decision === "rejected" && !comment.trim()) {
    throw new ApiError(400, "Rejection comment required");
  }

  const lateStatus = body.lateStatus;

  if (
    lateStatus !== undefined &&
    !["unknown", "on_time", "late"].includes(lateStatus)
  ) {
    throw new ApiError(400, "Invalid late status");
  }

  if (body.decision === "rejected" && lateStatus !== undefined) {
    throw new ApiError(
      400,
      "Late status can only change on approval"
    );
  }

  return {
    decision: body.decision,
    comment: comment.trim(),
    lateStatus,
  };
};

module.exports = {
  validateDate,
  validateMonth,
  validateId,
  validateTimes,
  validateAttendance,
  validateCorrection,
  validateReview,
};
