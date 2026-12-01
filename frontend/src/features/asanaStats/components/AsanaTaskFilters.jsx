const STATUS_OPTIONS = [
  { value: "all", label: "All Task Statuses" },
  { value: "on_time", label: "On Time" },
  { value: "completed_late", label: "Completed Late" },
  { value: "overdue", label: "Overdue" },
  { value: "pending", label: "Pending" },
  { value: "unknown", label: "Unknown" },
];

const AsanaTaskFilters = ({
  statusFilter = "all",
  onStatusChange,
  totalCount = 0,
  filteredCount = 0,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="text-xs text-slate-600">
        Showing{" "}
        <span className="font-semibold text-slate-900">{filteredCount}</span> of{" "}
        <span className="font-semibold text-slate-900">{totalCount}</span>{" "}
        tasks
      </div>

      <div className="flex items-center gap-2.5">
        <label
          htmlFor="asana-task-status-filter"
          className="text-xs font-medium text-slate-700"
        >
          Filter by Status:
        </label>
        <select
          id="asana-task-status-filter"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default AsanaTaskFilters;