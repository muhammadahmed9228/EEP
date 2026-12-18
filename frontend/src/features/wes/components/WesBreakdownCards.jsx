import { CheckSquare, Target } from "lucide-react";

const WesBreakdownCards = ({ wesData }) => {
  if (!wesData) return null;

  const {
    asanaScore,
    goalScore,
    goalPlanStatus,
    weights = { asana: 50, goals: 50 },
    asanaSummary,
  } = wesData;

  const asanaWeight = weights.asana ?? 50;
  const goalsWeight = weights.goals ?? 50;

  const hasAsanaScore = typeof asanaScore === "number";
  const hasGoalScore = typeof goalScore === "number";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Asana Performance Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Asana Performance
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Weight: {asanaWeight}% of WES (based on monthly on-time rate)
            </p>
          </div>
          <span className="p-2.5 rounded-lg bg-sky-50 text-sky-700 shrink-0">
            <CheckSquare className="h-4 w-4" />
          </span>
        </div>

        <div className="flex items-baseline justify-between pt-1">
          <span className="text-3xl font-bold text-slate-900">
            {hasAsanaScore ? `${asanaScore}%` : "—"}
          </span>
          <span className="text-xs text-slate-500">
            {typeof asanaSummary?.total === "number"
              ? `${asanaSummary.onTime ?? 0}/${asanaSummary.total} on-time`
              : "Not evaluated for this WES report"}
          </span>
        </div>

        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-600 rounded-full transition-all"
            style={{
              width: `${hasAsanaScore ? Math.min(100, Math.max(0, asanaScore)) : 0}%`,
            }}
          />
        </div>
      </div>

      {/* Monthly Goals Performance Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Monthly Goal Performance
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Weight: {goalsWeight}% of WES (quarterly goals excluded)
            </p>
          </div>
          <span className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 shrink-0">
            <Target className="h-4 w-4" />
          </span>
        </div>

        <div className="flex items-baseline justify-between pt-1">
          <span className="text-3xl font-bold text-slate-900">
            {hasGoalScore ? `${goalScore}%` : "—"}
          </span>
          <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 capitalize">
            Plan: {goalPlanStatus || "none"}
          </span>
        </div>

        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-600 rounded-full transition-all"
            style={{
              width: `${hasGoalScore ? Math.min(100, Math.max(0, goalScore)) : 0}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default WesBreakdownCards;