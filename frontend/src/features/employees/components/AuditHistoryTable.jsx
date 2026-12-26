import Disclosure from '../../../shared/components/Disclosure';
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getAuditLogsThunk, setAuditActionFilter, setAuditFilters, setAuditPage } from "../employeeSlice";
import Pagination from "../../../shared/components/Pagination";
import { RefreshCw } from "lucide-react";
import { Button, EmptyState, ErrorState, Field, TableSkeleton } from "../../../shared/components/DesignSystem";

const label = (v = "") => v.toLowerCase().replaceAll("_", " ");
const sentence = (v) => label(v).replace(/^./, (c) => c.toUpperCase());
const text = (v) => v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);

export default function AuditHistoryTable() {
  const dispatch = useDispatch();
  const { auditLogs, auditPagination: page, auditActionFilter: action, auditFilters: filters, auditActions, auditLoading, error } = useSelector((s) => s.employees);
  const [search, setSearch] = useState(filters.search);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  useEffect(() => { dispatch(getAuditLogsThunk()); }, [dispatch, action, filters, page.page, page.limit]);
  const apply = (e) => {
    e.preventDefault();
    dispatch(setAuditFilters({ search: search.trim(), from: from ? new Date(from + "T00:00:00").toISOString() : "", to: to ? new Date(to + "T23:59:59.999").toISOString() : "" }));
  };
  const clear = () => {
    setSearch(""); setFrom(""); setTo("");
    dispatch(setAuditActionFilter(""));
    dispatch(setAuditFilters({ search: "", from: "", to: "" }));
  };
  const filtered = Boolean(action || filters.search || filters.from || filters.to);
  const summary = (log) => log.changes?.length
    ? `${log.changes.length} ${log.changes.length === 1 ? "field" : "fields"} changed`
    : log.metadata?.event ? label(log.metadata.event)
      : Object.keys(log.metadata || {}).length ? "Event details recorded" : "No field changes recorded";

  return (
    <div className="ui-panel" aria-busy={auditLoading}>
      <form onSubmit={apply} className="ui-toolbar !items-end">
        <Field label="Search" className="w-full sm:w-56"><input value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} placeholder="Person, email or action" className="ui-field w-full" /></Field>
        <Disclosure desktopOpen title="Audit filters" className="w-full sm:w-auto">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Action"><select value={action} onChange={(e) => dispatch(setAuditActionFilter(e.target.value))} className="ui-field"><option value="">All actions</option>{auditActions.map((a) => <option key={a} value={a}>{sentence(a)}</option>)}</select></Field>
            <Field label="From"><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="ui-field" /></Field>
            <Field label="To"><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="ui-field" /></Field>
          </div>
        </Disclosure>
        <Button type="submit">Apply</Button>
        {(filtered || search || from || to) && <Button variant="ghost" onClick={clear}>Clear</Button>}
        <Button variant="ghost" className="ui-button-icon sm:ml-auto" disabled={auditLoading} onClick={() => dispatch(getAuditLogsThunk())} aria-label="Refresh audit history" title="Refresh audit history"><RefreshCw className={`h-3.5 w-3.5 ${auditLoading ? "animate-spin" : ""}`} /></Button>
      </form>
      {auditLoading && !auditLogs.length ? (
        <TableSkeleton label="Loading audit history" />
      ) : error ? (
        <ErrorState title="Audit history could not load" message={error} onRetry={() => dispatch(getAuditLogsThunk())} />
      ) : !auditLogs.length ? (
        <EmptyState title={filtered ? "No activity matches these filters" : "No activity recorded yet"} action={filtered && <Button onClick={clear}>Clear filters</Button>}>{filtered ? "Widen the dates or choose another action." : "Employee, goal and attendance changes are listed here as they happen."}</EmptyState>
      ) : (
        <table role="table" className="ui-table responsive-records md:table-fixed">
          <thead role="rowgroup"><tr role="row">{["What happened", "Done by", "Affected", "When"].map((v) => <th role="columnheader" key={v} className={v === "When" ? "w-[17%]" : ""}>{v}</th>)}</tr></thead>
          <tbody role="rowgroup">
            {auditLogs.map((log) => (
              <tr role="row" key={log._id || log.id} className="*:!align-top">
                <td role="cell" className="record-main">
                  <p className="font-medium">{sentence(log.metadata?.event || log.action)}</p>
                  <details className="text-xs text-slate-500">
                    <summary>{summary(log)}</summary>
                    <dl className="mt-2 space-y-1.5 break-words text-slate-700">
                      {(log.changes || []).map((c, i) => <div key={i}><dt className="font-medium">{c.field}</dt><dd>{text(c.oldValue)} → {text(c.newValue)}</dd></div>)}
                      {Object.entries(log.metadata || {}).map(([key, value]) => <div key={key}><dt className="font-medium">{sentence(key)}</dt><dd>{text(value)}</dd></div>)}
                      <div><dt className="font-medium">Event</dt><dd>{log.action}</dd></div>
                      <div><dt className="font-medium">Record</dt><dd>{log.target?.model} {text(log.target?.id)}</dd></div>
                      <div><dt className="font-medium">Audit ID</dt><dd>{log._id || log.id}</dd></div>
                    </dl>
                  </details>
                </td>
                <td role="cell" data-label="Done by"><p className="truncate">{log.actor?.name || log.actor?.email || "Unknown"}</p><p className="truncate text-xs text-slate-500" title={log.actor?.email}>{log.actor?.email}</p></td>
                <td role="cell" data-label="Affected"><p className="truncate">{log.target?.label || (log.target?.id ? log.target.model : "Batch operation")}</p><p className="truncate text-xs text-slate-500" title={log.target?.email}>{log.target?.email}</p></td>
                <td role="cell" data-label="When">{log.createdAt ? new Date(log.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!error && auditLogs.length > 0 && <Pagination page={page.page} totalPages={page.totalPages} total={page.total} limit={page.limit} loading={auditLoading} onPageChange={(p) => dispatch(setAuditPage(p))} />}
    </div>
  );
}
