import Disclosure from '../../../shared/components/Disclosure';
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getAuditLogsThunk, setAuditActionFilter, setAuditFilters, setAuditPage } from "../employeeSlice";
import Pagination from "../../../shared/components/Pagination";
import Loader from "../../../shared/components/Loader";

const label = (v = "") => v.toLowerCase().replaceAll("_", " ");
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
  return <div className="space-y-4">
    <form onSubmit={apply} className="rounded-xl border bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="font-semibold">Activity audit history</h3><p className="text-xs text-slate-500">All recorded employee, goal and attendance events. Use Next to see older records.</p></div>
        <button type="button" disabled={auditLoading} onClick={() => dispatch(getAuditLogsThunk())} className="rounded-lg border px-3 py-2 text-sm">Refresh</button>
      </div>
      <Disclosure desktopOpen title="Audit filters" className="min-w-0"><div className="flex flex-wrap items-end gap-3 text-xs text-slate-600">
        <label>Search<input value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} placeholder="Actor name, email or action" className="mt-1 block rounded-lg border px-3 py-2 text-sm" /></label>
        <label>Action<select value={action} onChange={(e) => dispatch(setAuditActionFilter(e.target.value))} className="mt-1 block rounded-lg border px-3 py-2 text-sm"><option value="">All actions</option>{auditActions.map((a) => <option key={a} value={a}>{label(a)}</option>)}</select></label>
        <label>From<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="mt-1 block rounded-lg border px-3 py-2 text-sm" /></label>
        <label>To<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="mt-1 block rounded-lg border px-3 py-2 text-sm" /></label>
        <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">Apply</button>
        <button type="button" onClick={clear} className="rounded-lg border px-3 py-2 text-sm">Clear</button>
      </div></Disclosure>
    </form>
    {auditLoading ? <Loader label="Loading audit history..." /> : error ? <div role="alert" className="rounded-xl border bg-white p-4 text-red-700">{error}</div> : !auditLogs.length ? <p className="rounded-xl border bg-white p-8 text-center text-sm">No recorded activity matches these filters.</p> :
      <div className="overflow-x-auto rounded-xl border bg-white"><table role="table" className="responsive-records min-w-full divide-y text-sm">
        <thead role="rowgroup" className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr role="row">{["Action", "Performed by", "Affected record", "Time (local)", "Details"].map((v) => <th role="columnheader" key={v} className="px-4 py-3">{v}</th>)}</tr></thead>
        <tbody role="rowgroup" className="divide-y">{auditLogs.map((log) => <tr role="row" key={log._id || log.id} className="align-top">
          <td role="cell" className="record-main px-4 py-3"><p className="font-medium capitalize">{label(log.metadata?.event || log.action)}</p><p className="text-xs text-slate-500">{log.action}</p></td>
          <td role="cell" data-label="Performed by" className="px-4 py-3"><p>{log.actor?.name || log.actor?.email || "Unknown actor"}</p><p className="text-xs text-slate-500">{log.actor?.email}</p><p className="text-xs capitalize text-slate-500">{log.actor?.role}</p></td>
          <td role="cell" data-label="Affected record" className="px-4 py-3"><p>{log.target?.label || (log.target?.id ? log.target.model : "Batch operation")}</p><p className="text-xs text-slate-500">{log.target?.email}</p><p className="break-all text-xs text-slate-400">{log.target?.model} {text(log.target?.id)}</p></td>
          <td role="cell" data-label="Time" className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}</td>
          <td role="cell" className="record-full min-w-64 max-w-lg px-4 py-3"><p className="text-xs text-slate-600">{log.changes?.length ? `${log.changes.length} field(s) changed` : log.metadata?.event ? label(log.metadata.event) : Object.keys(log.metadata || {}).length ? "Event details recorded" : "No field changes recorded"}</p>
            <details className="mt-2"><summary className="cursor-pointer text-xs font-medium">View details</summary><dl className="mt-2 space-y-2 break-words text-xs">
              {(log.changes || []).map((c, i) => <div key={i}><dt className="font-semibold">{c.field}</dt><dd>{text(c.oldValue)} → {text(c.newValue)}</dd></div>)}
              {Object.entries(log.metadata || {}).map(([key, value]) => <div key={key}><dt className="font-semibold capitalize">{label(key)}</dt><dd>{text(value)}</dd></div>)}
              <div><dt className="font-semibold">Audit record ID</dt><dd>{log._id || log.id}</dd></div>
            </dl></details>
          </td>
        </tr>)}</tbody>
      </table></div>}
    <Pagination page={page.page} totalPages={page.totalPages} total={page.total} limit={page.limit} onPageChange={(p) => dispatch(setAuditPage(p))} />
  </div>;
}
