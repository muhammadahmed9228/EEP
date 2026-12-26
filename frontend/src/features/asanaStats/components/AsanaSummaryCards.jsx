import { Metric, ProgressBar } from "../../../shared/components/DesignSystem";
import { TASK_STATUSES } from "../taskStatus";

const count = (value, word) => `${value} ${word}`;

const AsanaSummaryCards = ({ summary }) => {
  if (!summary) return null;

  const { total = 0, completed = 0, onTime = 0, delayed = 0, pending = 0, overdue = 0, completedLate = 0, unknown = 0, completionPct = 0, onTimePct = 0, delayedPct = 0, pendingPct = 0 } = summary;
  const rate = (value) => (total ? `${value}%` : null);
  const counts = { on_time: onTime, completed_late: completedLate, overdue, pending, unknown };
  const segments = TASK_STATUSES.map((status) => ({ ...status, count: counts[status.value] || 0 })).filter((status) => status.count > 0);

  return (
    <div className="space-y-2">
      <div className="lead-strip">
      <div className="ui-ink">
        <p className="metric-label">Finished on time</p>
        <p className="lead-value">{rate(onTimePct) ?? "—"} <small>{onTime} of {total}</small></p>
        <div className="mt-3"><ProgressBar label="Finished on time" value={total ? onTimePct : 0} /></div>
      </div>
      <div className="min-w-0">
      <div className="metric-strip">
        <Metric label="Due this month" value={total} note="Tasks with a deadline" />
        <Metric label="Completed" value={rate(completionPct)} note={count(completed, "tasks")} />
        <Metric label="Delayed" value={rate(delayedPct)} note={`${overdue} overdue, ${completedLate} finished late`} />
        <Metric label="Pending" value={rate(pendingPct)} note={count(pending, "not due yet")} />
      </div>
      {segments.length > 0 && (
        <div className="border-t border-slate-200 px-[18px] py-3.5">
          <div className="ui-stack" role="img" aria-label={segments.map((status) => `${status.label} ${status.count}`).join(", ")}>
            {segments.map((status) => (
              <span key={status.value} title={`${status.label}: ${status.count} of ${total}`} style={{ flex: `${status.count} 1 0`, background: status.color }} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600 tabular-nums">
            {segments.map((status) => (
              <li key={status.value} className="flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-[2px]" style={{ background: status.color }} />
                {status.label} <span className="font-medium text-slate-900">{status.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      </div>
      </div>
      {delayed !== overdue + completedLate && <p className="text-xs text-slate-500">{delayed} tasks are counted as delayed in total.</p>}
    </div>
  );
};

export default AsanaSummaryCards;
