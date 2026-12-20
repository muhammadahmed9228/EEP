import { useState, useEffect } from "react";
import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import Modal from "../../../shared/components/Modal";
import { Link } from "react-router-dom";
import { weightedReportedProgress } from "../../../shared/utils/performance";

const GoalApprovalDialog = ({
  isOpen,
  plan,
  initialDecision = "approved",
  onClose,
  onSubmit,
  loading = false,
  apiError = null,
}) => {
  const [decision, setDecision] = useState(initialDecision);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setDecision(initialDecision || "approved");
    setComment("");
    setError("");
  }, [initialDecision, plan, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedComment = comment.trim();

    if (decision === "rejected" && !trimmedComment) {
      setError("A rejection comment is required when rejecting a plan.");
      return;
    }

    setError("");
    onSubmit({
      decision,
      comment: trimmedComment,
    });
  };

  if (!plan) return null;

  const employeeName =
    typeof plan.employee === "object" && plan.employee !== null
      ? plan.employee.name
      : "Employee";

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      title={`Review Goal Plan — ${plan.period}`}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
          <p>
            <span className="font-semibold">Employee:</span> {employeeName}
          </p>
          <p>
            <span className="font-semibold">Plan Type:</span>{" "}
            <span className="capitalize">{plan.type}</span> ·{" "}
            <span className="font-semibold">Revision:</span> #{plan.revision || 1}
          </p>
        </div>

        {/* Goals Breakdown */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Selected Goals ({plan.goals?.length || 0})
          </p>
          <p className="text-xs text-slate-500">
            Total weight: {(plan.goals || []).reduce((sum, goal) => sum + Number(goal.weight || 0), 0)}% · Weighted reported progress: {weightedReportedProgress(plan.goals || [])}%
          </p>
          <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
            {(plan.goals || []).map((g, idx) => (
              <div
                key={g.templateId || idx}
                className="p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">{g.title}</p>
                  <p className="text-slate-500">
                    KPI: {g.kpi} · Target: {g.target}
                  </p>
                  <p className="mt-1 text-slate-600">Reported progress: {g.progressPct ?? 0}%</p>
                  {g.comment && <p className="mt-1 whitespace-pre-wrap text-slate-600">Employee note: {g.comment}</p>}
                </div>
                <span className="font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md shrink-0">
                  {g.weight}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {plan.reviewComment && <div className="border-l-2 border-slate-300 pl-3 text-xs text-slate-600"><p className="font-medium">Latest review feedback{plan.reviewedAt ? ` / ${new Date(plan.reviewedAt).toLocaleDateString()}` : ""}</p><p className="mt-1 whitespace-pre-wrap">{plan.reviewComment}</p></div>}
        <Link className="inline-block text-xs underline underline-offset-4" to={`/goals/plans/${plan.id || plan._id}`}>Open full plan details</Link>

        {/* Decision Selector */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setDecision("approved");
              setError("");
            }}
            className={`p-3 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
              decision === "approved"
                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold">Approve Plan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDecision("rejected");
              setError("");
            }}
            className={`p-3 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
              decision === "rejected"
                ? "border-red-600 bg-red-50 text-red-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <XCircle className="h-4 w-4 text-red-600 shrink-0" />
            <span className="text-xs font-semibold">Request changes</span>
          </button>
        </div>

        {/* Review Comment */}
        <div>
          <label htmlFor="goal-review-comment" className="block text-xs font-medium text-slate-700 mb-1">
            Review Comment{" "}
            {decision === "rejected" && (
              <span className="text-red-500">* Tell the employee what to change</span>
            )}
          </label>
          <textarea
            id="goal-review-comment"
            aria-required={decision === "rejected"}
            rows={3}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              if (error) setError("");
            }}
            placeholder={
              decision === "rejected"
                ? "Explain why this goal plan needs changes..."
                : "Optional approval note..."
            }
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>

        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
        )}

        <div className="workspace-form-actions flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-50 cursor-pointer ${
              decision === "rejected"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-emerald-700 hover:bg-emerald-800"
            }`}
          >
            {loading
              ? "Submitting..."
              : decision === "rejected"
                ? "Send feedback"
                : "Confirm Approval"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default GoalApprovalDialog;
