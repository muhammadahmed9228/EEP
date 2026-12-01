const WesContributionBar = ({ wesData, isUnavailable }) => {
  if (!wesData) return null;

  const {
    asanaScore,
    goalScore,
    weights = { asana: 50, goals: 50 },
    score,
  } = wesData;

  const asanaWeight = weights.asana ?? 50;
  const goalsWeight = weights.goals ?? 50;

  const hasAsana = typeof asanaScore === "number";
  const hasGoals = typeof goalScore === "number";

  const asanaContribution = hasAsana
    ? Number(((asanaScore * asanaWeight) / 100).toFixed(1))
    : null;
  const goalsContribution = hasGoals
    ? Number(((goalScore * goalsWeight) / 100).toFixed(1))
    : null;

  const totalContribution =
    !isUnavailable && typeof score === "number"
      ? score
      : asanaContribution !== null && goalsContribution !== null
        ? Number((asanaContribution + goalsContribution).toFixed(1))
        : null;

  const asanaBarWidth =
    asanaContribution !== null
      ? Math.min(100, Math.max(0, asanaContribution))
      : 0;
  const goalsBarWidth =
    goalsContribution !== null
      ? Math.min(100, Math.max(0, goalsContribution))
      : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            50 / 50 Contribution Breakdown
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Formula: (Asana On-Time % × {asanaWeight}%) + (Monthly Goal
            Performance × {goalsWeight}%)
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1 rounded-full self-start sm:self-auto">
          Combined:{" "}
          {!isUnavailable && totalContribution !== null
            ? `${totalContribution}%`
            : "Unavailable"}
        </span>
      </div>

      {/* Stacked Contribution Bar */}
      <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden flex">
        <div
          className="h-full bg-sky-600 transition-all"
          style={{ width: `${asanaBarWidth}%` }}
          title={`Asana contribution: ${asanaContribution ?? 0}%`}
        />
        <div
          className="h-full bg-emerald-600 transition-all"
          style={{ width: `${goalsBarWidth}%` }}
          title={`Goals contribution: ${goalsContribution ?? 0}%`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600 shrink-0" />
            <span className="font-medium text-slate-700">
              Asana Share ({asanaWeight}% weight)
            </span>
          </div>
          <span className="font-bold text-slate-900">
            {asanaContribution !== null ? `+${asanaContribution}%` : "—"}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 shrink-0" />
            <span className="font-medium text-slate-700">
              Monthly Goals Share ({goalsWeight}% weight)
            </span>
          </div>
          <span className="font-bold text-slate-900">
            {goalsContribution !== null ? `+${goalsContribution}%` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
};

export default WesContributionBar;