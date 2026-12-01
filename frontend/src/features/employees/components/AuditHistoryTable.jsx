import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { History } from "lucide-react";
import {
  getAuditLogsThunk,
  setAuditActionFilter,
  setAuditPage,
} from "../employeeSlice";
import Pagination from "../../../shared/components/Pagination";
import Loader from "../../../shared/components/Loader";

const AUDIT_ACTIONS = [
  { value: "", label: "All Actions" },
  { value: "EMPLOYEE_CREATED", label: "Employee Created" },
  { value: "EMPLOYEE_UPDATED", label: "Employee Updated" },
  { value: "EMPLOYEE_STATUS_CHANGED", label: "Status Changed" },
  { value: "EMPLOYEES_IMPORTED", label: "Employees Imported" },
];

const AuditHistoryTable = () => {
  const dispatch = useDispatch();
  const {
    auditLogs,
    auditPagination,
    auditActionFilter,
    auditLoading,
    error,
  } = useSelector((state) => state.employees);

  useEffect(() => {
    dispatch(getAuditLogsThunk());
  }, [
    dispatch,
    auditActionFilter,
    auditPagination.page,
    auditPagination.limit,
  ]);

  const formatTimestamp = (ts) => {
    if (!ts) return "—";
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? String(ts) : d.toLocaleString();
  };

  const renderChanges = (log) => {
    const changes = log.changes || log.changedFields || log.details;
    if (!changes) return <span className="text-slate-400">—</span>;

    if (Array.isArray(changes)) {
      return (
        <ul className="space-y-1 text-xs">
          {changes.map((item, idx) => (
            <li key={idx}>
              <span className="font-medium text-slate-800">{item.field}:</span>{" "}
              <span className="text-red-600 line-through">
                {String(item.oldValue ?? "null")}
              </span>{" "}
              →{" "}
              <span className="text-emerald-700 font-medium">
                {String(item.newValue ?? "null")}
              </span>
            </li>
          ))}
        </ul>
      );
    }

    if (typeof changes === "object") {
      const entries = Object.entries(changes);
      if (!entries.length) return <span className="text-slate-400">—</span>;

      return (
        <ul className="space-y-1 text-xs">
          {entries.map(([field, val]) => {
            const isDiff =
              val &&
              typeof val === "object" &&
              ("old" in val || "new" in val || "from" in val || "to" in val);

            if (isDiff) {
              const oldVal = val.old ?? val.from ?? "—";
              const newVal = val.new ?? val.to ?? "—";
              return (
                <li key={field}>
                  <span className="font-medium text-slate-800">{field}:</span>{" "}
                  <span className="text-red-600 line-through">
                    {String(oldVal)}
                  </span>{" "}
                  →{" "}
                  <span className="text-emerald-700 font-medium">
                    {String(newVal)}
                  </span>
                </li>
              );
            }

            return (
              <li key={field}>
                <span className="font-medium text-slate-800">{field}:</span>{" "}
                <span className="text-slate-600">{String(val)}</span>
              </li>
            );
          })}
        </ul>
      );
    }

    return <span className="text-xs text-slate-600">{String(changes)}</span>;
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Employee Audit Logs
          </h3>
        </div>

        <select
          value={auditActionFilter}
          onChange={(e) => dispatch(setAuditActionFilter(e.target.value))}
          aria-label="Filter audit logs by action"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          {AUDIT_ACTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {auditLoading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <Loader label="Loading audit history..." />
        </div>
      ) : error ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center text-sm text-red-600">
          {error}
        </div>
      ) : !auditLogs.length ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No audit logs found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Employee activity records will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Changed Fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {auditLogs.map((log, idx) => {
                  const actor =
                    typeof log.actor === "object"
                      ? log.actor?.name || log.actor?.email
                      : log.actorName || log.actor || "—";
                  const target =
                    typeof log.target === "object"
                      ? log.target?.name || log.target?.email
                      : log.targetName || log.target || "—";

                  return (
                    <tr key={log.id || log._id || idx} className="align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {actor}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {target}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">
                        {formatTimestamp(log.createdAt || log.timestamp)}
                      </td>
                      <td className="px-4 py-3">{renderChanges(log)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        page={auditPagination.page}
        totalPages={auditPagination.totalPages}
        total={auditPagination.total}
        limit={auditPagination.limit}
        onPageChange={(page) => dispatch(setAuditPage(page))}
      />
    </div>
  );
};

export default AuditHistoryTable;