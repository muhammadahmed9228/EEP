import { useState, useEffect } from "react";
import Modal from "../../../shared/components/Modal";

const toLocalDateTimeInput = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const tzOffsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
};

const toIsoTimestamp = (localDateTime) => {
  if (!localDateTime) return null;
  const date = new Date(localDateTime);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
};

const LATE_STATUS_OPTIONS = [
  { value: "on_time", label: "On Time" },
  { value: "late", label: "Late" },
  { value: "unknown", label: "Unknown" },
];

const AttendanceFormModal = ({
  isOpen,
  onClose,
  mode = "create", // "create" | "edit"
  initialRecord = null,
  employeesList = [],
  defaultEmployeeId = "",
  defaultDate = "",
  submitting = false,
  error = null,
  onSubmit,
}) => {
  const isEdit = mode === "edit";

  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [lateStatus, setLateStatus] = useState("unknown");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setValidationError("");

    if (isEdit && initialRecord) {
      setEmployeeId(
        initialRecord.employee?.id ||
          initialRecord.employee?._id ||
          initialRecord.employee ||
          ""
      );
      setDate(initialRecord.date || "");
      setCheckIn(toLocalDateTimeInput(initialRecord.checkIn));
      setCheckOut(toLocalDateTimeInput(initialRecord.checkOut));
      setLateStatus(initialRecord.lateStatus || "unknown");
    } else {
      const resolvedEmpId =
        defaultEmployeeId && defaultEmployeeId !== "me"
          ? defaultEmployeeId
          : "";
      const todayStr = defaultDate || new Date().toISOString().slice(0, 10);
      setEmployeeId(resolvedEmpId);
      setDate(todayStr);
      setCheckIn(`${todayStr}T09:00`);
      setCheckOut(`${todayStr}T17:00`);
      setLateStatus("on_time");
    }
  }, [isOpen, isEdit, initialRecord, defaultEmployeeId, defaultDate]);

  const handleDateChange = (nextDate) => {
    setDate(nextDate);
    if (!isEdit && nextDate) {
      if (checkIn && checkIn.length >= 16) {
        setCheckIn(`${nextDate}${checkIn.slice(10)}`);
      }
      if (checkOut && checkOut.length >= 16) {
        setCheckOut(`${nextDate}${checkOut.slice(10)}`);
      }
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setValidationError("");

    if (!isEdit && !employeeId) {
      setValidationError("Please select an employee.");
      return;
    }

    if (!isEdit && !date) {
      setValidationError("Please select an attendance date.");
      return;
    }

    if (!checkIn && !checkOut) {
      setValidationError("Please enter at least a check-in or check-out time.");
      return;
    }

    const checkInIso = toIsoTimestamp(checkIn);
    const checkOutIso = toIsoTimestamp(checkOut);

    if (checkInIso && checkOutIso && new Date(checkOutIso) < new Date(checkInIso)) {
      setValidationError("Check-out time cannot be earlier than check-in time.");
      return;
    }

    if (isEdit) {
      onSubmit({
        checkIn: checkInIso,
        checkOut: checkOutIso,
        lateStatus,
      });
    } else {
      onSubmit({
        employeeId,
        date,
        ...(checkInIso ? { checkIn: checkInIso } : {}),
        ...(checkOutIso ? { checkOut: checkOutIso } : {}),
        lateStatus,
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Attendance (${date})` : "Create Attendance Record"}
      size="md"
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {(validationError || error) && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {validationError || error}
          </div>
        )}

        {!isEdit && (
          <div>
            <label
              htmlFor="att-modal-employee"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Employee <span className="text-red-500">*</span>
            </label>
            <select
              id="att-modal-employee"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            >
              <option value="">Select an employee...</option>
              {employeesList.map((emp) => {
                const empId = emp.id || emp._id;
                return (
                  <option key={empId} value={empId}>
                    {emp.name}
                    {emp.employeeId ? ` (${emp.employeeId})` : ""}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {!isEdit && (
          <div>
            <label
              htmlFor="att-modal-date"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Date <span className="text-red-500">*</span>
            </label>
            <input
              id="att-modal-date"
              type="date"
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="att-modal-checkin"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Check-In (Local Time)
            </label>
            <input
              id="att-modal-checkin"
              type="datetime-local"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="att-modal-checkout"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Check-Out (Local Time)
            </label>
            <input
              id="att-modal-checkout"
              type="datetime-local"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="att-modal-latestatus"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Late Status
          </label>
          <select
            id="att-modal-latestatus"
            value={lateStatus}
            onChange={(e) => setLateStatus(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {LATE_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? "Saving..."
              : isEdit
                ? "Save Changes"
                : "Create Record"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AttendanceFormModal;