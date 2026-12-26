import { EmptyState, ProgressBar } from "../../../shared/components/DesignSystem";

const WesGoalsBreakdown = ({ goalSummary, goalScore }) => {
  const goals = goalSummary?.goals || [];

  return (
    <section className="ui-panel min-w-0">
      <div className="ui-panel-header">
        <h2 className="ui-section-title">Monthly goals</h2>
        <p className="text-xs text-slate-500 tabular-nums">
          {[typeof goalScore === "number" && `${goalScore}% weighted`, goalSummary?.period, goalSummary?.revision > 1 && `revision ${goalSummary.revision}`].filter(Boolean).join(" · ")}
        </p>
      </div>
      {!goals.length ? (
        <EmptyState title="No goal breakdown for this month">Goals are listed here once a monthly plan is approved.</EmptyState>
      ) : (
        <table role="table" className="ui-table responsive-records md:table-fixed">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader">Goal</th>
              <th role="columnheader" className="w-[30%]">Progress</th>
              <th role="columnheader" className="num w-[14%]">Weight</th>
              <th role="columnheader" className="num w-[18%]">Goal points</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {goals.map((goal, idx) => {
              const weight = Number(goal.weight) || 0;
              const progressPct = Math.min(100, Math.max(0, Number(goal.progressPct) || 0));
              return (
                <tr role="row" key={goal.templateId || idx}>
                  <td role="cell" className="record-main font-medium">{goal.title || "Untitled goal"}</td>
                  <td role="cell" data-label="Progress" className="record-full">
                    <div className="flex items-center gap-3">
                      <div className="flex-1"><ProgressBar label={`${goal.title} progress`} value={progressPct} /></div>
                      <span className="w-10 text-right">{progressPct}%</span>
                    </div>
                  </td>
                  <td role="cell" data-label="Weight" className="num">{weight}%</td>
                  <td role="cell" data-label="Goal points" className="num font-medium">{Number(((progressPct * weight) / 100).toFixed(1))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
};

export default WesGoalsBreakdown;
