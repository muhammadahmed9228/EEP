import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button, EmptyState, SearchField, StatusBadge } from "../../../shared/components/DesignSystem";
import Pagination from "../../../shared/components/Pagination";
import { taskStatus } from "../taskStatus";

const PAGE_SIZE = 20;

const formatDateValue = (val) => {
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  if (!val) return "—";
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return String(val);
  return parsed.toLocaleDateString("en-CA");
};

// Filters, table and pagination share one panel. `empty` explains why there is nothing to show.
const AsanaTaskTable = ({ tasks = [], toolbar, empty }) => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const matching = useMemo(() => tasks.filter((task) => (task.name || "").toLowerCase().includes(query)), [tasks, query]);
  const totalPages = Math.ceil(matching.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const visible = matching.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="ui-panel">
      <div className="ui-toolbar">
        {toolbar}
        <SearchField label="Search tasks by name" className="w-full sm:ml-auto sm:w-56" placeholder="Search tasks" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      {!tasks.length ? (
        empty
      ) : !matching.length ? (
        <EmptyState title="No tasks match your search" action={<Button onClick={() => setSearch("")}>Clear search</Button>} />
      ) : (
        <table role="table" className="ui-table responsive-records md:table-fixed">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader">Task</th>
              <th role="columnheader" className="w-[13%]">Due</th>
              <th role="columnheader" className="w-[13%]">Completed</th>
              <th role="columnheader" className="w-[17%]">Status</th>
              <th role="columnheader" className="w-14"><span className="sr-only">Asana link</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {visible.map((task, idx) => {
              const status = taskStatus(task.status);
              return (
                <tr role="row" key={task.gid || idx}>
                  <td role="cell" className="record-main"><div className="cell-title truncate !text-[13.5px]" title={task.name}>{task.name || "Untitled task"}</div></td>
                  <td role="cell" data-label="Due">{formatDateValue(task.dueDate || task.dueOn || task.dueAt)}</td>
                  <td role="cell" data-label="Completed" className={task.completedAt ? "" : "text-slate-400"}>{task.completedAt ? formatDateValue(task.completedDate || task.completedAt) : "—"}</td>
                  <td role="cell" data-label="Status"><StatusBadge label={status.label} tone={status.tone} /></td>
                  <td role="cell" className="record-menu text-right">
                    {task.url && /^https:\/\/(app\.)?asana\.com\//i.test(task.url) && (
                      <a href={task.url} target="_blank" rel="noopener noreferrer" title="Open in Asana" aria-label={`Open ${task.name || "task"} in Asana`} className="ui-button ui-button-ghost ui-button-icon"><ExternalLink className="h-3.5 w-3.5" /></a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {matching.length > PAGE_SIZE && <Pagination page={currentPage} totalPages={totalPages} total={matching.length} limit={PAGE_SIZE} onPageChange={setPage} />}
    </div>
  );
};

export default AsanaTaskTable;
