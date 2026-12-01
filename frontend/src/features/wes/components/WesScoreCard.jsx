import { Gauge, AlertCircle, Clock, Sparkles } from "lucide-react";

const WesScoreCard = ({ wesData, isUnavailable }) => {
  if (!wesData) return null;

  const {
    month,
    status,
    score,
    source,
    reason,
    calculatedAt,
    weights = { asana: 50, goals: 50 },
  } = wesData;

  const formattedScore =
    !isUnavailable && typeof score === "number" ? `${score}%` : "Unavailable";

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 text-white px-3 py-1 text-xs font-semibold">
              <Gauge className="h-3.5 w-3.5" />
              Work Efficiency Score ({month})
            </span>

            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize ${
                isUnavailable
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-sky-50 text-sky-700 border-sky-200"
              }`}
            >
              {status || (isUnavailable ? "unavailable" : "provisional")}
            </span>

            {source && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                <Sparkles className="h-3 w-3" />
                {source}
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-3 pt-1">
            <span
              className={`text-4xl font-bold tracking-tight ${
                isUnavailable ? "text-slate-500 text-2xl" : "text-slate-900"
              }`}
            >
              {formattedScore}
            </span>
            {!isUnavailable && (
              <span className="text-xs font-medium text-slate-500">
                Provisional score ({weights.asana ?? 50}% Asana +{" "}
                {weights.goals ?? 50}% Monthly Goals)
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500">
            Provisional live calculation — not a finalized performance score.
          </p>
        </div>

        {calculatedAt && (
          <div className="flex items-center gap-2 text-xs text-slate-500 self-start lg:self-center bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <span className="block text-[11px] text-slate-400">
                Last Calculated
              </span>
              <span className="font-medium text-slate-700">
                {new Date(calculatedAt).toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>

      {isUnavailable && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-amber-200 bg-amber-50/80 p-4 flex items-start gap-3 text-sm text-amber-900"
        >
          <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              WES is unavailable for {month}
            </p>
            <p className="text-xs text-amber-800 leading-relaxed">
              {reason ||
                "WES requires an approved monthly goal plan and at least one Asana task due in the selected reporting month."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default WesScoreCard;