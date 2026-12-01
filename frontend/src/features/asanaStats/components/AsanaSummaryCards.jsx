import {
  ListTodo,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Hourglass,
} from "lucide-react";

const AsanaSummaryCards = ({ summary }) => {
  if (!summary) return null;

  const {
    total = 0,
    completed = 0,
    onTime = 0,
    delayed = 0,
    pending = 0,
    overdue = 0,
    completedLate = 0,
    withoutDeadline = 0,
    completionPct = 0,
    onTimePct = 0,
    delayedPct = 0,
    pendingPct = 0,
  } = summary;

  const cards = [
    {
      label: "Total Tasks (Due in Month)",
      value: total,
      pctText:
        withoutDeadline > 0
          ? `${withoutDeadline} without deadline excluded`
          : "Monthly deadline total",
      icon: ListTodo,
      accent: "text-slate-900 bg-slate-100",
    },
    {
      label: "Completed",
      value: completed,
      pctText: `${completionPct}% completion`,
      icon: CheckCircle2,
      accent: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "On-time",
      value: onTime,
      pctText: `${onTimePct}% on-time rate`,
      icon: Clock,
      accent: "text-sky-700 bg-sky-50",
    },
    {
      label: "Delayed",
      value: delayed,
      pctText: `${delayedPct}% delayed (${completedLate} late, ${overdue} overdue)`,
      icon: AlertTriangle,
      accent: "text-red-700 bg-red-50",
    },
    {
      label: "Pending",
      value: pending,
      pctText: `${pendingPct}% pending`,
      icon: Hourglass,
      accent: "text-amber-700 bg-amber-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map(({ label, value, pctText, icon: Icon, accent }) => (
        <div
          key={label}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">{label}</span>
            <span className={`p-2 rounded-lg shrink-0 ${accent}`}>
              <Icon className="h-4 w-4" />
            </span>
          </div>

          <div>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{pctText}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AsanaSummaryCards;