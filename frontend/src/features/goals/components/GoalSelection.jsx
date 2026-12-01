import { Check, Plus, Target } from "lucide-react";
import Loader from "../../../shared/components/Loader";

const GoalSelection = ({
  templates = [],
  selectedGoals = [],
  planType = "monthly",
  loading = false,
  onToggleGoal,
}) => {
  const maxSelectable = planType === "quarterly" ? 1 : 3;
  const selectedIds = new Set(
    selectedGoals.map((item) => item.templateId || item.id || item._id)
  );

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <Loader label={`Loading active ${planType} goal templates...`} />
      </div>
    );
  }

  if (!templates.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-sm font-semibold text-slate-900">
          No active {planType} goal templates available
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Contact HR or CEO to publish active {planType} templates in the Goal
          Library.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Select from Goal Library ({planType === "quarterly" ? "Quarterly" : "Monthly"})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {planType === "quarterly"
              ? "Choose exactly 1 active quarterly template (100% weight)."
              : "Choose exactly 3 distinct active monthly templates (total weight 100%)."}
          </p>
        </div>
        <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 self-start sm:self-auto">
          {selectedGoals.length} / {maxSelectable} selected
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[28rem] overflow-y-auto pr-1">
        {templates.map((tpl) => {
          const tplId = tpl.id || tpl._id;
          const isSelected = selectedIds.has(tplId);
          const isLimitReached =
            !isSelected && selectedGoals.length >= maxSelectable;

          return (
            <div
              key={tplId}
              className={`rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                isSelected
                  ? "border-slate-900 bg-slate-50/80 ring-1 ring-slate-900"
                  : isLimitReached
                    ? "border-slate-200 bg-slate-50/40 opacity-60"
                    : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                    {tpl.title}
                  </h4>
                  {tpl.category && (
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 shrink-0">
                      {tpl.category}
                    </span>
                  )}
                </div>

                {tpl.description && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {tpl.description}
                  </p>
                )}

                <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1">
                    <Target className="h-3.5 w-3.5 text-slate-400" />
                    <strong className="font-medium">KPI:</strong> {tpl.kpi}
                  </span>
                  <span>
                    <strong className="font-medium">Target:</strong> {tpl.target}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isLimitReached}
                  onClick={() => onToggleGoal(tpl)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none ${
                    isSelected
                      ? "bg-slate-900 text-white hover:bg-slate-800"
                      : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Selected
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      Select Goal
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GoalSelection;