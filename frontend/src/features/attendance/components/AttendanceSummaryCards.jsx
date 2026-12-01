import {
  CalendarCheck2,
  Clock,
  AlertTriangle,
  HelpCircle,
  Timer,
} from "lucide-react";

const AttendanceSummaryCards = ({ summary }) => {
  if (!summary) return null;

  const {
    presentDays = 0,
    lateDays = 0,
    onTimeDays = 0,
    unknownLateDays = 0,
    incompleteDays = 0,
    totalHours = 0,
  } = summary;

  const cards = [
    {
      label: "Present Days",
      value: presentDays,
      subtext: `${onTimeDays} on-time · ${unknownLateDays} unverified`,
      icon: CalendarCheck2,
      accent: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Late Days",
      value: lateDays,
      subtext:
        lateDays > 0
          ? "Marked late in records"
          : "No late check-ins recorded",
      icon: AlertTriangle,
      accent: "text-amber-700 bg-amber-50",
    },
    {
      label: "Total Hours Worked",
      value: `${totalHours} hrs`,
      subtext: "Server-calculated monthly total",
      icon: Clock,
      accent: "text-sky-700 bg-sky-50",
    },
    {
      label: "Incomplete Records",
      value: incompleteDays,
      subtext:
        incompleteDays > 0
          ? "Missing check-in or check-out"
          : "All recorded days complete",
      icon: Timer,
      accent: "text-red-700 bg-red-50",
    },
    {
      label: "Unverified Late Status",
      value: unknownLateDays,
      subtext: "Awaiting schedule policy / HR review",
      icon: HelpCircle,
      accent: "text-slate-700 bg-slate-100",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map(({ label, value, subtext, icon: Icon, accent }) => (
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
            <p className="text-xs text-slate-500 mt-1">{subtext}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AttendanceSummaryCards;