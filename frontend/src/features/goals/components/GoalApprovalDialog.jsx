import { useState, useEffect } from "react";
import { Button, Field, FormActions, Notice } from "../../../shared/components/DesignSystem";
import Modal from "../../../shared/components/Modal";
import { Link } from "react-router-dom";
import { weightedReportedProgress } from "../../../shared/utils/performance";
import GoalList from "./GoalList";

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
      setError("Add a comment so the employee knows what to change.");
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

  const facts = [
    plan.type === "quarterly" ? "Quarterly" : "Monthly",
    `revision ${plan.revision || 1}`,
    `${weightedReportedProgress(plan.goals || [])}% weighted progress reported`,
  ].join(", ");

  return (
    <Modal isOpen={isOpen} onClose={loading ? () => {} : onClose} title={`Review goal plan, ${plan.period}`} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            <p className="text-base font-semibold">{employeeName}</p>
            <p className="text-sm text-slate-500">{facts}</p>
          </div>
          <Link className="ui-link" to={`/goals/plans/${plan.id || plan._id}`}>Open full plan</Link>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200"><GoalList goals={plan.goals} /></div>

        {plan.reviewComment && (
          <Notice>
            <span className="font-medium">Previous feedback{plan.reviewedAt ? `, ${new Date(plan.reviewedAt).toLocaleDateString()}` : ""}: </span>
            <span className="whitespace-pre-wrap">{plan.reviewComment}</span>
          </Notice>
        )}

        <fieldset>
          <legend className="ui-label">Decision</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[["approved", "Approve plan", "The employee can start reporting progress."], ["rejected", "Request changes", "The employee gets your comment and can resubmit."]].map(([value, label, help]) => (
              <label key={value} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors ${decision === value ? "border-slate-900 bg-slate-50" : "border-slate-300 hover:bg-slate-50"}`}>
                <input type="radio" name="decision" value={value} checked={decision === value} onChange={() => { setDecision(value); setError(""); }} className="mt-0.5 h-4 w-4 accent-slate-900" />
                <span><span className="block font-medium">{label}</span><span className="block text-xs text-slate-500">{help}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label={decision === "rejected" ? "What should change?" : "Comment (optional)"} required={decision === "rejected"} error={error}>
          <textarea
            aria-required={decision === "rejected"}
            rows={3}
            value={comment}
            onChange={(e) => { setComment(e.target.value); if (error) setError(""); }}
            placeholder={decision === "rejected" ? "Tell the employee what to change before resubmitting" : ""}
            className="ui-field w-full"
          />
        </Field>

        {apiError && <Notice tone="danger">{apiError}</Notice>}

        <FormActions>
          <Button onClick={onClose} disabled={loading}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={loading}>{loading ? "Submitting" : decision === "rejected" ? "Send feedback" : "Approve plan"}</Button>
        </FormActions>
      </form>
    </Modal>
  );
};

export default GoalApprovalDialog;
