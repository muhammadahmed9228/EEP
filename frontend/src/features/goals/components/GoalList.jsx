import { ProgressBar } from "../../../shared/components/DesignSystem";

// One goal per row with its weight and progress in fixed columns, so weights read down
// the page and visibly add up to the total.
export default function GoalList({ goals = [], showProgress = true }) {
  const total = Math.round(goals.reduce((sum, goal) => sum + Number(goal.weight || 0), 0) * 100) / 100;
  const layout = showProgress ? "sm:grid-cols-[minmax(0,1fr)_minmax(140px,240px)_64px]" : "sm:grid-cols-[minmax(0,1fr)_64px]";
  return (
    <div className="text-sm">
      <ul className="divide-y divide-slate-100">
        {goals.map((goal, index) => {
          const progress = Math.min(100, Math.max(0, Number(goal.progressPct) || 0));
          return (
            <li key={goal.templateId || index} className={`grid grid-cols-[minmax(0,1fr)_64px] items-start gap-x-6 gap-y-2 px-[18px] py-3.5 ${layout}`}>
              <div className="min-w-0">
                <p className="cell-title">{goal.title}</p>
                <p className="text-xs text-slate-500">{goal.kpi}, target {goal.target}</p>
                {goal.comment && <p className="mt-1 text-xs whitespace-pre-wrap text-slate-600">Note: {goal.comment}</p>}
              </div>
              {showProgress && (
                <div className="order-last col-span-2 sm:order-none sm:col-span-1">
                  <p className="mb-1.5 text-xs text-slate-600 tabular-nums"><strong className="font-semibold text-slate-900">{progress}%</strong> done</p>
                  <ProgressBar label={`${goal.title} progress`} value={progress} />
                </div>
              )}
              <p className="text-right font-semibold tabular-nums">{goal.weight}%<span className="block text-xs font-normal text-slate-500">weight</span></p>
            </li>
          );
        })}
      </ul>
      <p className="flex justify-between border-t border-slate-200 px-[18px] py-2.5 text-xs text-slate-600 tabular-nums">
        <span>{goals.length} {goals.length === 1 ? "goal" : "goals"}</span>
        <span className={total === 100 ? "" : "text-amber-800"}>Total weight {total}%</span>
      </p>
    </div>
  );
}
