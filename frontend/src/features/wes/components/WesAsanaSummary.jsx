const WesAsanaSummary = ({ asanaSummary }) => {
  if (!asanaSummary) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Asana Task Summary
        </h3>
        <p className="text-xs text-slate-500">
          Asana was not evaluated for this WES report. A missing summary does not mean you have no tasks. View Task Performance for independent Asana results.
        </p>
      </div>
    );
  }

  const {
    total = 0,
    completed = 0,
    onTime = 0,
    delayed = 0,
    pending = 0,
    onTimePct = 0,
  } = asanaSummary;

  const metrics = [
    { label: "Total Due", value: total, tone: "text-slate-900 bg-slate-50" },
    {
      label: "Completed",
      value: completed,
      tone: "text-emerald-700 bg-emerald-50/60",
    },
    { label: "On Time", value: onTime, tone: "text-sky-700 bg-sky-50/60" },
    { label: "Delayed", value: delayed, tone: "text-red-700 bg-red-50/60" },
    { label: "Pending", value: pending, tone: "text-amber-800 bg-amber-50/60" },
    {
      label: "On-Time %",
      value: `${onTimePct}%`,
      tone: "text-indigo-700 bg-indigo-50/60",
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Asana Task Summary
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tasks due in the selected reporting month
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {metrics.map(({ label, value, tone }) => (
          <div
            key={label}
            className={`rounded-lg border border-slate-200/80 p-3 ${tone}`}
          >
            <span className="block text-[11px] font-medium opacity-80">
              {label}
            </span>
            <span className="block text-lg font-bold mt-0.5">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WesAsanaSummary;