import { useEffect, useMemo, useState } from 'react';
import Modal from '../../../shared/components/Modal';
import api from '../../../shared/services/api';

const labels = { linked: 'Linked', needs_review: 'Review email match', unlinked: 'Unlinked', missing_email: 'Email unavailable', conflict: 'Conflict detected', unavailable: 'Unavailable', excluded: 'Excluded' };
const summaries = { linked: 'Linked', newCompany: 'New company email', newPersonal: 'New personal email', unlinked: 'Unlinked', conflicts: 'Conflicts', review: 'Needs review', unavailable: 'Unavailable', missingEmail: 'No email', excluded: 'Excluded' };
const base = '/employees/asana/workspaces';

async function loadDirectory(config) {
  const employees = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const { data } = await api.get('/employees', { ...config, params: { page, limit: 100 } });
    employees.push(...data.data.employees);
    pages = data.data.pagination.totalPages;
  }
  return employees;
}

function ReviewPanel({ onSyncSuccess, initialEmployeeId }) {
  const [workspace, setWorkspace] = useState('');
  const [employees, setEmployees] = useState([]);
  const [preview, setPreview] = useState(null);
  const [decisions, setDecisions] = useState({});
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [reviewing, setReviewing] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    const load = async () => {
      setBusy(true); setError('');
      try {
        const { data } = await api.get(base, config);
        const gid = data.data.workspaces[0]?.gid;
        if (!gid) throw new Error('The configured workspace is unavailable');
        setWorkspace(gid);
        const [response, directory] = await Promise.all([
          api.get(`${base}/${gid}/preview`, config),
          loadDirectory(config),
        ]);
        if (!controller.signal.aborted) { setPreview(response.data.data); setEmployees(directory); }
      } catch (failure) { if (!controller.signal.aborted) setError(failure.message); }
      finally { if (!controller.signal.aborted) setBusy(false); }
    };
    load();
    return () => controller.abort();
  }, [refresh]);

  const employeesById = useMemo(() => new Map(employees.map(employee => [employee.id, employee])), [employees]);
  const staged = Object.values(decisions).filter(decision => decision.action);
  const missingInput = staged.some(decision => decision.action === 'link' && !employeesById.has(decision.employeeId) || decision.action === 'create' && !decision.loginEmail?.trim());
  const rows = (preview?.users || []).filter(row => (!filter || row.status === filter) && `${row.name} ${row.email} ${row.asanaUserGid}`.toLowerCase().includes(search.trim().toLowerCase()));
  function change(row, values) {
    setReviewing(false);
    setDecisions(previous => ({ ...previous, [row.asanaUserGid]: { ...previous[row.asanaUserGid], gid: row.asanaUserGid, ...values } }));
  }
  async function apply() {
    setBusy(true); setError('');
    try {
      const payload = staged.map(decision => decision.action === 'link'
        ? { ...decision, revision: employeesById.get(decision.employeeId).identityRevision || 0 } : decision);
      const { data } = await api.post(`${base}/${workspace}/sync`, { previewId: preview.previewId, decisions: payload });
      setResult(data.data); setDecisions({}); setReviewing(false);
      onSyncSuccess?.();
      const [response, directory] = await Promise.all([api.get(`${base}/${workspace}/preview`), loadDirectory()]);
      setPreview(response.data.data);
      setEmployees(directory);
    } catch (failure) { setError(failure.message || 'Could not apply review'); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    {!preview && busy && <p role="status" className="text-sm text-slate-500">Loading workspace memberships…</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {error && <button type="button" disabled={busy} className="ui-button" onClick={() => { setDecisions({}); setReviewing(false); setRefresh(value => value + 1); }}>Refresh preview</button>}
    {result && <p role="status" className="text-sm text-emerald-800">Created {result.created}, linked {result.linked}, excluded {result.excluded}, included {result.included}, already applied {result.skipped}.</p>}
    {preview && <>
      <p className="text-sm"><strong>{preview.total}</strong> workspace memberships discovered. Choose the accounts and actions you have reviewed.</p>
      <dl className="flex flex-wrap gap-x-5 gap-y-2 border-y border-slate-200 py-3 text-xs">{Object.entries(summaries).map(([key, label]) => <div key={key} className="flex gap-1"><dt>{label}</dt><dd className="font-semibold">{preview.counts[key]}</dd></div>)}</dl>
      {!preview.previewId && <p className="text-sm text-slate-500">Preview only. Identity management is disabled.</p>}
      <div className="flex flex-wrap gap-2"><input aria-label="Search Asana accounts" type="search" className="ui-field" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search Asana accounts"/><select aria-label="Account filter" className="ui-field" value={filter} onChange={event => setFilter(event.target.value)}><option value="">All statuses</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
      <div className="overflow-x-auto sm:max-h-[42vh] sm:overflow-auto rounded-lg border border-slate-200"><table role="table" className="responsive-records w-full text-left"><thead role="rowgroup" className="bg-slate-50"><tr role="row"><th role="columnheader" scope="col" className="p-3">Asana account</th><th role="columnheader" scope="col" className="p-3">Status</th><th role="columnheader" scope="col" className="p-3">Review action</th></tr></thead><tbody role="rowgroup" className="divide-y divide-slate-100">
        {rows.map(row => {
          const decision = decisions[row.asanaUserGid] || {};
          const target = row.status === 'conflict' ? '' : row.mongoUserId || initialEmployeeId || row.suggestedEmployeeId || '';
          const label = row.name || row.asanaUserGid;
          return <tr role="row" key={row.asanaUserGid}><td role="cell" className="record-main p-3"><span className="block font-medium">{label}</span><span className="break-all text-xs text-slate-600">{row.email || 'Email unavailable'}</span></td><td role="cell" data-label="Status" className="p-3">{labels[row.status]}{row.isGuest === true && <span className="block text-xs text-slate-500">Asana guest</span>}{row.emailChanged && <span className="block text-xs text-amber-800">Asana email changed</span>}</td><td role="cell" className="record-full space-y-2 p-3">
            {row.active && preview.previewId && <select disabled={busy} aria-label={`Action for ${label}`} className="ui-field w-full" value={decision.action || ''} onChange={event => change(row, { action: event.target.value, employeeId: target, loginEmail: '' })}>
              <option value="">No change</option>{row.status === 'excluded' ? <option value="include">Include in review</option> : <><option value="link">Link or refresh existing employee</option>{row.status === 'unlinked' && <option value="create">Create employee without access</option>}<option value="exclude">Exclude from sync</option></>}
            </select>}
            {decision.action === 'link' && <select disabled={busy} aria-label={`Employee for ${label}`} className="ui-field w-full" value={decision.employeeId} onChange={event => change(row, { employeeId: event.target.value })}><option value="">Choose employee</option>{employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} ({employee.email})</option>)}</select>}
            {decision.action === 'create' && <input disabled={busy} type="email" className="ui-field w-full" aria-label={`EEP login email for ${label}`} placeholder="Approved employee email" value={decision.loginEmail} onChange={event => change(row, { loginEmail: event.target.value })}/>}
          </td></tr>;
        })}
      </tbody></table>{!rows.length && <p className="p-3 text-sm text-slate-500">No matching Asana accounts.</p>}</div>
      {reviewing && <ul className="max-h-36 space-y-1 overflow-auto rounded-lg border border-slate-200 p-3 text-sm">{staged.map(decision => <li key={decision.gid}>{preview.users.find(row => row.asanaUserGid === decision.gid)?.name || decision.gid} / {decision.action}{decision.employeeId && decision.action === 'link' && ` / ${employeesById.get(decision.employeeId)?.name}`}</li>)}</ul>}
      <div className="flex justify-end"><button type="button" className="ui-button ui-button-primary" disabled={busy || !staged.length || staged.length > 50 || missingInput} onClick={() => reviewing ? apply() : setReviewing(true)}>{busy ? 'Working…' : reviewing ? 'Apply reviewed decisions' : `Review ${staged.length} decisions`}</button></div>
    </>}
  </div>;
}

export default function AsanaSyncPanel({ isOpen, onClose, onSyncSuccess, initialEmployeeId }) {
  return <Modal isOpen={isOpen} onClose={onClose} size="xl" title="Review Asana accounts">{isOpen && <ReviewPanel onSyncSuccess={onSyncSuccess} initialEmployeeId={initialEmployeeId}/>}</Modal>;
}
