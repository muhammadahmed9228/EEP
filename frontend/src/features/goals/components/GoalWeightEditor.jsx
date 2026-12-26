import { X } from "lucide-react";
import { Button, ProgressBar } from "../../../shared/components/DesignSystem";

const GoalWeightEditor = ({ selectedGoals = [], planType = "monthly", onWeightChange, onRemoveGoal }) => {
  const isQuarterly = planType === "quarterly";
  const totalWeight = Math.round(selectedGoals.reduce((sum, item) => sum + (Number(item.weight) || 0), 0) * 100) / 100;
  const difference = Math.round((100 - totalWeight) * 100) / 100;

  return (
    <>
      <div className="ui-panel-header">
        <div>
          <h2 className="ui-section-title">Your plan</h2>
          <p className="text-xs text-slate-500">
            {isQuarterly ? "A quarterly plan has one goal at 100%." : "Weight is how much a goal counts toward your score."}
          </p>
        </div>
      </div>
      {!selectedGoals.length ? (
        <p className="px-[18px] py-5 text-sm text-slate-500">Goals you choose appear here so you can set their weights.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {selectedGoals.map((goal) => (
            <li key={goal.templateId} className="flex items-center gap-3 px-[18px] py-2.5">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">{goal.title}</p>
                <p className="text-xs text-slate-500">{goal.kpi}, target {goal.target}</p>
              </div>
              <span className="flex items-center gap-1 text-sm text-slate-500">
                <input
                  type="number"
                  min={0.01}
                  max={100}
                  step={0.01}
                  disabled={isQuarterly}
                  value={isQuarterly ? 100 : goal.weight}
                  onChange={(e) => onWeightChange(goal.templateId, e.target.value === "" ? "" : Number(e.target.value))}
                  aria-label={`Weight for ${goal.title}`}
                  className="ui-field w-18 text-right tabular-nums"
                />
                %
              </span>
              <Button variant="ghost" className="ui-button-icon" onClick={() => onRemoveGoal(goal.templateId)} aria-label={`Remove ${goal.title}`}><X className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}
      {selectedGoals.length > 0 && (
        <div className="border-t border-slate-200 px-[18px] py-3">
          <p className="mb-2 flex justify-between text-sm tabular-nums">
            <span className="font-medium">Total weight</span>
            <span className={difference === 0 ? "font-semibold" : "font-medium text-amber-800"}>
              {totalWeight}%{difference !== 0 && ` (${Math.abs(difference)}% ${difference > 0 ? "left to assign" : "over"})`}
            </span>
          </p>
          <ProgressBar label="Weight assigned" value={totalWeight} />
        </div>
      )}
    </>
  );
};

export default GoalWeightEditor;
