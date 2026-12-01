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

const CorrectionRequestModal = ({
  isOpen,
  onClose,
  record = null,
  submitting = false,
  error = null,
  onSubmit,
}) => {
  const [proposedCheckIn, setProposedCheckIn] = useState("");
  const [proposedCheckOut, setProposedCheckOut] = useState("");
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!isOpen || !record) return;
    setValidationError("");
    setProposedCheckIn(
      record.checkIn
        ? toLocalDateTimeInput(record.checkIn)
        : record.date
          ? `${record.date}T09:00`
          : ""
    );
    setProposedCheckOut(
      record.checkOut
        ? toLocalDateTimeInput(record.checkOut)
        : record.date
          ? `${record.date}T17:00`
          : ""
    );
    setReason("");
  }, [isOpen, record]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError("");

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setValidationError("Please provide a reason for the attendance correction.");
      return;
    }

    const checkInIso = toIsoTimestamp(proposedCheckIn);
    const checkOutIso = toIsoTimestamp(proposedCheckOut);

    if (!checkInIso && !checkOutIso) {
      setValidationError(
        "Please provide at least a proposed check-in or check-out time."
      );
      return;
    }

    if (
      checkInIso &&
      checkOutIso &&
      new Date(checkOutIso) < new Date(checkInIso)
    ) {
      setValidationError(
        "Proposed check-out cannot be earlier than proposed check-in."
      );
      return;
    }

    onSubmit({
      ...(checkInIso ? { proposedCheckIn: checkInIso } : {}),
      ...(checkOutIso ? { proposedCheckOut: checkOutIso } : {}),
      reason: trimmedReason,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Request Attendance Correction${record?.date ? ` (${record.date})` : ""}`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {(validationError || error) && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {validationError || error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="corr-proposed-checkin"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Proposed Check-In
            </label>
            <input
              id="corr-proposed-checkin"
              type="datetime-local"
              value={proposedCheckIn}
              onChange={(e) => setProposedCheckIn(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="corr-proposed-checkout"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Proposed Check-Out
            </label>
            <input
              id="corr-proposed-checkout"
              type="datetime-local"
              value={proposedCheckOut}
              onChange={(e) => setProposedCheckOut(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="corr-reason"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Reason <span className="text-red-500">*</span>
          </label>
          <textarea
            id="corr-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this attendance record needs correction..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            required
          />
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
            {submitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default CorrectionRequestModal;