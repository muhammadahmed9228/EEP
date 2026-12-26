import { Link } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { Button, Notice, StatusBadge } from "../../../shared/components/DesignSystem";
import { weightedReportedProgress } from "../../../shared/utils/performance";
import { planStatus } from "../goalStatus";
import GoalList from "./GoalList";

// The plan being worked on now: approved, for this month or this quarter.
function isCurrent(plan) {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const quarter = `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  return plan.status === "approved" && [month, quarter].includes(plan.period);
}

const GoalPlanCard = ({ plan, showEmployee = false, linkToDetails = true, onResubmit, children }) => {
  if (!plan) return null;

  const goals = plan.goals || [];
  const employee = typeof plan.employee === "object" ? plan.employee : null;
  const status = planStatus(plan.status);
  const current = isCurrent(plan);
  const facts = [
    showEmployee && employee?.department,
    showEmployee && employee?.email,
    plan.revision > 1 && `Revision ${plan.revision}`,
  ].filter(Boolean).join(" · ");

  return (
    <section className="ui-panel">
      <div className={`${current ? "ui-ink flex flex-wrap items-center !rounded-b-none !shadow-none" : "ui-toolbar"} justify-between !gap-x-6 !gap-y-3 !px-[18px] !py-3.5`}>
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-lg font-semibold tracking-tight">
              {showEmployee && employee ? `${employee.name}, ` : ""}
              <span className="capitalize">{plan.type}</span> plan, {plan.period}
            </h2>
            <StatusBadge {...status} />
          </div>
          {facts && <p className="mt-0.5 text-xs text-slate-500">{facts}</p>}
        </div>
        <p className={`text-right text-xs ${current ? "ink-muted" : "text-slate-600"}`}><span className={`mr-1.5 font-semibold tracking-tight tabular-nums ${current ? "text-2xl text-brand" : "text-xl text-slate-900"}`}>{weightedReportedProgress(goals)}%</span>weighted progress</p>
        <div className="flex flex-wrap items-center gap-2">
          {plan.status === "rejected" && onResubmit && <Button onClick={() => onResubmit(plan)}><RotateCcw className="h-3.5 w-3.5" />Revise and resubmit</Button>}
          {linkToDetails && <Link to={`/goals/plans/${plan.id || plan._id}`} className="ui-button">Details</Link>}
        </div>
      </div>
      {plan.reviewComment && (
        <div className="px-[18px] pt-3.5">
          <Notice tone={plan.status === "rejected" ? "warning" : "neutral"}>
            <span className="font-medium">{plan.status === "rejected" ? "Changes requested: " : "Reviewer comment: "}</span>
            <span className="whitespace-pre-wrap">{plan.reviewComment}</span>
          </Notice>
        </div>
      )}
      <GoalList goals={goals} />
      {children && <div className="border-t border-slate-200 px-[18px] py-3.5">{children}</div>}
    </section>
  );
};

export default GoalPlanCard;
