import { ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import Pagination from "../../../shared/components/Pagination";

const TASK_STATUS_STYLES = {
  on_time: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed_late: "bg-amber-50 text-amber-800 border-amber-200",
  overdue: "bg-red-50 text-red-700 border-red-200",
  pending: "bg-sky-50 text-sky-700 border-sky-200",
  unknown: "bg-slate-100 text-slate-700 border-slate-200",
};

const formatDateValue = (val) => {
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  if (!val) return "—";
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return String(val);
  return parsed.toLocaleDateString("en-CA");
};

const formatStatusLabel = (status) => {
  if (!status) return "Unknown";
  return String(status)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const AsanaTaskTable = ({ tasks = [] }) => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const matching = useMemo(() => tasks.filter((task) => (task.name || "").toLowerCase().includes(query)), [tasks, query]);
  const totalPages = Math.ceil(matching.length / 20);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const visible = matching.slice((currentPage - 1) * 20, currentPage * 20);
  if (!tasks.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-900">
          No Asana tasks match the selected filter
        </p>
        <p className="text-xs text-slate-500">
          Try switching the task status filter or selecting another month.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <input type="search" aria-label="Search tasks by name" placeholder="Search tasks…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-72" />
        <span className="text-xs text-slate-500">{matching.length} matching task(s)</span>
      </div>
      {!matching.length && <p className="px-4 py-6 text-sm text-slate-500">No tasks match your search. Clear the search to see tasks again.</p>}
      <div className="overflow-x-auto">
        <table role="table" className="responsive-records min-w-full divide-y divide-slate-200 text-sm">
          <thead role="rowgroup" className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr role="row">
              <th role="columnheader" className="px-4 py-3.5">Task Name</th>
              <th role="columnheader" className="px-4 py-3.5">Due Date</th>
              <th role="columnheader" className="px-4 py-3.5">Completed Date</th>
              <th role="columnheader" className="px-4 py-3.5">Status</th>
              <th role="columnheader" className="px-4 py-3.5 text-right">Asana Link</th>
            </tr>
          </thead>

          <tbody role="rowgroup" className="divide-y divide-slate-200 bg-white">
            {visible.map((task, idx) => {
              const statusKey = (task.status || "unknown").toLowerCase();
              const badgeClass =
                TASK_STATUS_STYLES[statusKey] || TASK_STATUS_STYLES.unknown;
              const dueDate = task.dueDate || task.dueOn || task.dueAt;

              return (
                <tr role="row"
                  key={task.gid || idx}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td role="cell" className="record-main px-4 py-3.5 font-medium text-slate-900">
                    <div className="max-w-md truncate" title={task.name}>
                      {task.name || "Untitled Task"}
                    </div>
                  </td>

                  <td role="cell" data-label="Due" className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {formatDateValue(dueDate)}
                  </td>

                  <td role="cell" data-label="Completed" className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {task.completedAt ? formatDateValue(task.completedDate || task.completedAt) : "—"}
                  </td>

                  <td role="cell" data-label="Status" className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${badgeClass}`}
                    >
                      {formatStatusLabel(task.status)}
                    </span>
                  </td>

                  <td role="cell" className="record-full px-4 py-3.5 whitespace-nowrap text-right">
                    {task.url && /^https:\/\/(app\.)?asana\.com\//i.test(task.url) ? (
                      <a
                        href={task.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                      >
                        Open in Asana
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {matching.length > 20 && <Pagination page={currentPage} totalPages={totalPages} total={matching.length} limit={20} onPageChange={setPage} />}
    </div>
  );
};

export default AsanaTaskTable;
