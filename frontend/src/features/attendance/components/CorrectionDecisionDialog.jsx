import { useState, useEffect } from "react";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";

const LATE_STATUS_OPTIONS = [
  { value: "on_time", label: "On Time" },
  { value: "late", label: "Late" },
  { value: "unknown", label: "Unknown" },
];

const formatTime = (isoString) => {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return String(isoString);
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const CorrectionDecisionDialog = ({
  isOpen,
  onClose,
  correction = null,
  decision = "approved", // "approved" | "rejected"
  submitting = false,
  error = null,
  onConfirmDecision,
}) => {
  const isApprove = decision === "approved";

  const [comment, setComment] = useState("");
  const [lateStatus, setLateStatus] = useState("on_time");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setComment("");
    setLateStatus("on_time");
    setValidationError("");
  }, [isOpen, correction, decision]);

  const handleConfirm = () => {
    setValidationError("");
    const trimmedComment = comment.trim();

    if (!isApprove && !trimmedComment) {
      setValidationError("A review comment is mandatory when rejecting a request.");
      return;
    }

    if (isApprove) {
      onConfirmDecision({
        decision: "approved",
        ...(trimmedComment ? { comment: trimmedComment } : {}),
        lateStatus,
      });
    } else {
      onConfirmDecision({
        decision: "rejected",
        comment: trimmedComment,
      });
    }
  };

  const empName =
    typeof correction?.employee === "object"
      ? correction.employee?.name || correction.employee?.email
      : correction?.employeeName || "Employee";

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title={
        isApprove
          ? "Approve Attendance Correction"
          : "Reject Attendance Correction"
      }
      message={
        isApprove
          ? `Approve proposed attendance times for ${empName} on ${correction?.date || "selected date"}?`
          : `Reject the attendance correction request from ${empName} on ${correction?.date || "selected date"}?`
      }
      confirmLabel={isApprove ? "Approve Request" : "Reject Request"}
      variant={isApprove ? "default" : "danger"}
      loading={submitting}
    >
      <div className="space-y-3 text-left">
        {(validationError || error) && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {validationError || error}
          </div>
        )}

        {correction && (
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
            <div>
              <span className="font-medium text-slate-800">Proposed Check-In:</span>{" "}
              {formatTime(correction.proposedCheckIn)}
            </div>
            <div>
              <span className="font-medium text-slate-800">Proposed Check-Out:</span>{" "}
              {formatTime(correction.proposedCheckOut)}
            </div>
            <div>
              <span className="font-medium text-slate-800">Employee Reason:</span>{" "}
              {correction.reason}
            </div>
          </div>
        )}

        {isApprove && (
          <div>
            <label
              htmlFor="decision-late-status"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Updated Late Status
            </label>
            <select
              id="decision-late-status"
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
        )}

        <div>
          <label
            htmlFor="decision-review-comment"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Review Comment {!isApprove && <span className="text-red-500">*</span>}
          </label>
          <textarea
            id="decision-review-comment"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              isApprove
                ? "Optional verification note (e.g., Verified by HR.)"
                : "Required reason for rejection..."
            }
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>
    </ConfirmDialog>
  );
};

export default CorrectionDecisionDialog;