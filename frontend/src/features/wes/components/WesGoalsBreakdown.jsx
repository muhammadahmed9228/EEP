const WesGoalsBreakdown = ({ goalSummary, goalScore }) => {
  const goals = goalSummary?.goals || [];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Monthly Goals Breakdown
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {goalSummary?.period
              ? `Period: ${goalSummary.period}${
                  goalSummary.revision ? ` · Rev #${goalSummary.revision}` : ""
                }`
              : "Approved monthly goal weights and reported progress"}
          </p>
        </div>

        {typeof goalScore === "number" && (
          <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-xs font-semibold self-start sm:self-auto">
            Goal Score: {goalScore}%
          </span>
        )}
      </div>

      {!goals.length ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
          No approved monthly goal plan breakdown available for this month.
        </div>
      ) : (
        <div className="space-y-3">
          {goals.map((goal, idx) => {
            const weight = Number(goal.weight) || 0;
            const progressPct = Math.min(
              100,
              Math.max(0, Number(goal.progressPct) || 0)
            );
            const weightedContribution = Number(
              ((progressPct * weight) / 100).toFixed(1)
            );

            return (
              <div
                key={goal.templateId || idx}
                className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/40 space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <span className="text-sm font-semibold text-slate-900">
                    {goal.title || "Untitled Goal"}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      Weight: {weight}%
                    </span>
                    <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                      +{weightedContribution} pts
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Progress</span>
                    <span className="font-semibold text-slate-800">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WesGoalsBreakdown;