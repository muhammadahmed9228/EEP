import { useState, useEffect } from "react";
import { Save, Lock } from "lucide-react";

const GoalProgressForm = ({
  goal,
  isApprovedPlan = false,
  onSave,
  loading = false,
}) => {
  const [progressPct, setProgressPct] = useState(
    Number(goal?.progressPct) || 0
  );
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
      setError("Progress must be between 0 and 100.");
      return;
    }

    setError("");
    onSave({
      templateId: goal.templateId,
      progressPct: numericPct,
      comment: comment.trim(),
    });
  };

  if (!isApprovedPlan) {
    return (
      <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center gap-2 text-xs text-slate-500">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        <span>
          Progress tracking unlocks once HR or CEO approves this plan.
        </span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 pt-3 border-t border-slate-100 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Progress (0–100%)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={progressPct}
            onChange={(e) => {
              setProgressPct(e.target.value);
              if (error) setError("");
            }}
            className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Progress Comment
          </label>
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share milestone updates or blockers..."
            className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Save className="h-3.5 w-3.5" />
          {loading ? "Saving..." : "Save Progress"}
        </button>
      </div>
    </form>
  );
};

export default GoalProgressForm;