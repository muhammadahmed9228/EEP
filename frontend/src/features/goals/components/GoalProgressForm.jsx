import { useEffect, useState } from "react";
import { Button, Field } from "../../../shared/components/DesignSystem";

const GoalProgressForm = ({ goal, isApprovedPlan = false, onSave, loading = false }) => {
  const [progressPct, setProgressPct] = useState(Number(goal?.progressPct) || 0);
  const [comment, setComment] = useState(goal?.comment || "");
  const [error, setError] = useState("");

  useEffect(() => {
    setProgressPct(Number(goal?.progressPct) || 0);
    setComment(goal?.comment || "");
    setError("");
  }, [goal]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isApprovedPlan) return;

    const numericPct = Number(progressPct);
    if (Number.isNaN(numericPct) || numericPct < 0 || numericPct > 100) {
      setError("Enter a number from 0 to 100.");
      return;
    }

    setError("");
    onSave({
      templateId: goal.templateId,
      progressPct: numericPct,
      comment: comment.trim(),
    });
  };

  if (!isApprovedPlan) return null;

  return (
    <form onSubmit={handleSubmit} className="py-3">
      <p className="mb-2 text-sm font-medium">{goal.title}</p>
      <div className="grid items-end gap-3 sm:grid-cols-[110px_minmax(0,1fr)_auto]">
        <Field label="Progress (%)">
          <input type="number" min={0} max={100} step={1} value={progressPct} aria-invalid={Boolean(error)} onChange={(e) => { setProgressPct(e.target.value); if (error) setError(""); }} className="ui-field w-full tabular-nums" />
        </Field>
        <Field label="Comment">
          <input type="text" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Milestones or blockers" className="ui-field w-full" />
        </Field>
        <Button type="submit" disabled={loading}>{loading ? "Saving" : "Save progress"}</Button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </form>
  );
};

export default GoalProgressForm;
