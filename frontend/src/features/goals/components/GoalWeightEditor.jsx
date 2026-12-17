import { Trash2, AlertCircle, CheckCircle2 } from "lucide-react";

const GoalWeightEditor = ({
  selectedGoals = [],
  planType = "monthly",
  onWeightChange,
  onRemoveGoal,
}) => {
  const requiredCount = planType === "quarterly" ? 1 : 3;
  const totalWeight = selectedGoals.reduce(
    (sum, item) => sum + (Number(item.weight) || 0),
    0
  );

  const countValid = selectedGoals.length === requiredCount;
  const weightValid =
    planType === "quarterly"
      ? selectedGoals.length === 1 && Number(selectedGoals[0]?.weight) === 100
      : Math.round(totalWeight * 100) === 10000 && selectedGoals.every((g) => Number(g.weight) > 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Your plan
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {planType === "quarterly"
              ? "Quarterly plan requires 1 goal with 100% weight."
              : "Weight means importance. Suggested weights are filled when you choose 3 goals; you can adjust them."}
          </p>
        </div>

        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
            weightValid
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-amber-50 text-amber-800 border border-amber-200"
          }`}
        >
          Total: {totalWeight}%
        </span>
      </div>

      {!selectedGoals.length ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
          No goals selected yet. Pick templates from the Goal Library panel.
        </div>
      ) : (
        <div className="space-y-3">
          {selectedGoals.map((goal) => {
            const id = goal.templateId;
            const isQuarterly = planType === "quarterly";

            return (
              <div
                key={id}
                className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {goal.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    KPI: {goal.kpi} · Target: {goal.target}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center">
                  <label className="text-xs font-medium text-slate-600">
                    Weight (%)
                  </label>
                  <input
                    type="number"
                    min={0.01}
                    max={100}
                    step={0.01}
                    disabled={isQuarterly}
                    value={isQuarterly ? 100 : goal.weight}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const parsed = raw === "" ? "" : Number(raw);
                      onWeightChange(id, parsed);
                    }}
                    aria-label={`Weight for ${goal.title}`}
                    className="w-20 px-2.5 py-1.5 text-sm font-semibold text-right border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100 disabled:text-slate-600"
                  />

                  <button
                    type="button"
                    onClick={() => onRemoveGoal(id)}
                    title="Remove goal"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Real-time Validation Summary */}
      <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
        <div
          className={`flex items-center gap-1.5 ${
            countValid ? "text-emerald-700" : "text-slate-600"
          }`}
        >
          {countValid ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          )}
          <span>
            Goal count: {selectedGoals.length} of {requiredCount} required
          </span>
        </div>

        <div
          className={`flex items-center gap-1.5 ${
            weightValid ? "text-emerald-700" : "text-slate-600"
          }`}
        >
          {weightValid ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          )}
          <span>
            Total weight: {totalWeight}% (must equal 100%)
          </span>
        </div>
      </div>
    </div>
  );
};

export default GoalWeightEditor;
