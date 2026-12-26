import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../../shared/services/api";
import EmployeeAvatar from "../../../shared/components/EmployeeAvatar";
import { Skeleton } from "../../../shared/components/DesignSystem";

export default function ReviewQueue() {
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/goal-plans", { params: { status: "pending", page: 1, limit: 5 } })
      .then((response) => { if (active) setQueue(response.data.data); })
      .catch((failure) => { if (active) setError(failure.message || "The approval queue is unavailable."); });
    return () => { active = false; };
  }, []);

  const total = queue?.pagination?.total;
  return (
    <section className="ui-panel">
      <div className="ui-panel-header">
        <h2 className="ui-section-title">Awaiting your review{total > 0 && <span className="ui-tag ml-2 align-middle" data-tone="brand">{total}</span>}</h2>
        <Link to="/goals/approvals" className="ui-link">All approvals</Link>
      </div>
      {error ? (
        <p role="alert" className="px-[18px] py-3 text-sm text-red-700">{error}</p>
      ) : !queue ? (
        <div role="status" aria-label="Loading approvals" className="space-y-3 px-[18px] py-4"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3.5 w-1/2" /></div>
      ) : queue.plans?.length ? (
        <ul className="divide-y divide-slate-100">
          {queue.plans.map((plan) => (
            <li key={plan.id}>
              <Link to={`/goals/plans/${plan.id}`} className="flex items-center gap-3 px-[18px] py-2.5 text-sm hover:bg-slate-50">
                <EmployeeAvatar name={plan.employee?.name} size="h-8 w-8" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{plan.employee?.name || "Employee"}</span>
                  <span className="block text-xs text-slate-500"><span className="capitalize">{plan.type}</span> plan, {plan.period}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-[18px] py-3 text-sm text-slate-500">No goal plans are waiting. New submissions appear here.</p>
      )}
    </section>
  );
}
