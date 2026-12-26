import { Link } from "react-router-dom";
import { EmptyState } from "../../../shared/components/DesignSystem";

const WesAsanaSummary = ({ asanaSummary, independent = false, error }) => {
  const rows = asanaSummary && [
    ["Due this month", asanaSummary.total ?? 0],
    ["Completed", asanaSummary.completed ?? 0],
    ["On time", asanaSummary.onTime ?? 0],
    ["Delayed", asanaSummary.delayed ?? 0],
    ["Pending", asanaSummary.pending ?? 0],
  ];
  return (
    <section className="ui-panel">
      <div className="ui-panel-header">
        <h2 className="ui-section-title">Asana tasks</h2>
        <Link className="ui-link" to="/asana-stats">Open tasks</Link>
      </div>
      {rows ? (
        <>
          <dl className="divide-y divide-slate-100 text-sm">
            {rows.map(([label, value]) => <div key={label} className="flex justify-between px-[18px] py-2"><dt className="text-slate-600">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>)}
          </dl>
          {independent && <p className="border-t border-slate-200 px-[18px] py-2.5 text-xs text-slate-500">Shown for reference. These tasks have not been counted in a score yet.</p>}
        </>
      ) : error ? (
        <p role="alert" className="px-[18px] py-3 text-sm text-red-700">{error}</p>
      ) : (
        <EmptyState title="Not evaluated yet">A missing summary does not mean there are no tasks.</EmptyState>
      )}
    </section>
  );
};

export default WesAsanaSummary;
