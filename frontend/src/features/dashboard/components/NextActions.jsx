import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Skeleton, StatusBadge } from "../../../shared/components/DesignSystem";

const priorityTone = { High: "danger", Medium: "warning", Low: "neutral" };
const priorityEdge = { High: "border-red-500", Medium: "border-amber-400", Low: "border-slate-300" };

export default function NextActions({ actions, loading, incomplete }) {
  return (
    <section className="ui-panel">
      <div className="ui-panel-header"><h2 className="ui-section-title">What to do next</h2></div>
      {loading ? (
        <div role="status" aria-label="Checking priorities" className="space-y-3 px-[18px] py-4"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3.5 w-1/2" /></div>
      ) : actions.length ? (
        <ul className="divide-y divide-slate-100">
          {actions.map((item) => (
            <li key={item.title}>
              <Link to={item.to} onClick={item.onClick} className={`block border-l-[3px] px-[15px] py-3.5 hover:bg-slate-50 ${priorityEdge[item.priority]}`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="cell-title">{item.title}</span>
                  <StatusBadge label={item.priority} tone={priorityTone[item.priority]} title={`${item.priority} priority`} />
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">{item.detail}</span>
                <span className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-slate-900">{item.action}<ArrowRight className="h-3 w-3" /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-[18px] py-3 text-sm text-slate-500">
          {incomplete ? "Some data did not load, so priorities could not be checked. Refresh to try again." : "Nothing needs attention in this month's data."}
        </p>
      )}
    </section>
  );
}
