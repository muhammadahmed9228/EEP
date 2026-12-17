import { Link } from "react-router-dom";
import {
  Calendar,
  ChevronRight,
  MessageSquareWarning,
  RotateCcw,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";

const STATUS_STYLES = {
  approved: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: CheckCircle2,
  },
  pending: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    icon: Clock,
  },
  rejected: {
    badge: "bg-red-50 text-red-700 border-red-200",
    icon: XCircle,
  },
};

const GoalPlanCard = ({
  plan,
  showEmployee = false,
  onResubmit,
  children,
}) => {
  if (!plan) return null;

  const planId = plan.id || plan._id;
  const statusKey = (plan.status || "pending").toLowerCase();
  const statusMeta = STATUS_STYLES[statusKey] || STATUS_STYLES.pending;
  const StatusIcon = statusMeta.icon;
  const goals = plan.goals || [];

  const avgProgress = goals.length
    ? Math.round(
        goals.reduce((sum, g) => sum + (Number(g.progressPct) || 0), 0) /
          goals.length
      )
    : 0;

  const employeeInfo =
    typeof plan.employee === "object" && plan.employee !== null
      ? plan.employee
      : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Calendar className="h-4 w-4 text-slate-500" />
              {plan.period}
            </span>

            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 capitalize">
              {plan.type}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize ${statusMeta.badge}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {statusKey === "pending" ? "Awaiting review" : statusKey === "rejected" ? "Changes requested" : "Approved"}
            </span>

            {plan.revision > 1 && (
              <span className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                Rev #{plan.revision}
              </span>
            )}
          </div>

          {showEmployee && employeeInfo && (
            <p className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                {employeeInfo.name}
              </span>{" "}
              ({employeeInfo.email})
              {employeeInfo.department ? ` · ${employeeInfo.department}` : ""}
              {employeeInfo.employeeId ? ` · ${employeeInfo.employeeId}` : ""}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusKey === "rejected" && onResubmit && (
            <button
              type="button"
              onClick={() => onResubmit(plan)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Revise & resubmit
            </button>
          )}

          <Link
            to={`/goals/plans/${planId}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Details
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Review Comment Banner */}
      {plan.reviewComment && (
        <div
          className={`px-5 py-3 text-xs border-b flex items-start gap-2 ${
            statusKey === "rejected"
              ? "bg-red-50/70 border-red-100 text-red-800"
              : "bg-slate-50 border-slate-100 text-slate-700"
          }`}
        >
          <MessageSquareWarning className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">HR / CEO Review Comment: </span>
            <span>{plan.reviewComment}</span>
          </div>
        </div>
      )}

      {/* Plan Goals Summary */}
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {goals.length} {goals.length === 1 ? "Goal" : "Goals"} in Plan
          </span>
          <span>Average Reported Progress: {avgProgress}%</span>
        </div>

        <details open={statusKey === "pending" && showEmployee ? true : undefined}>
        <summary className="cursor-pointer text-sm font-medium text-slate-700">Goals, weights & progress</summary>
        <div className="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {goals.map((g, idx) => {
            const pct = Math.min(100, Math.max(0, Number(g.progressPct) || 0));
            return (
              <div
                key={g.templateId || idx}
                className="p-3.5 bg-white space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {g.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      KPI: {g.kpi} · Target: {g.target}
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 self-start sm:self-auto">
                    Weight: {g.weight}%
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Reported Progress</span>
                    <span className="font-semibold text-slate-800">{pct}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-900 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {g.comment && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded px-2.5 py-1.5">
                    <span className="font-medium text-slate-700">Note: </span>
                    {g.comment}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        </details>

        {children}
      </div>
    </div>
  );
};

export default GoalPlanCard;
