import { useEffect, useState } from 'react';
import api from '../../../shared/services/api';
import { Button, Notice } from '../../../shared/components/DesignSystem';
import AsanaSyncPanel from './AsanaSyncPanel';

const formFields = [
  ['companyEmail', 'Company email'], ['personalEmail', 'Personal email'],
  ['attendanceEmail', 'Attendance email'], ['pendingLoginEmail', 'New EEP login email'],
];
const attendanceLabels = { active: 'Authorized', verification_pending: 'Verification pending', not_registered: 'Not registered', pending_approval: 'Pending approval', inactive: 'Disabled', revoked: 'Access revoked', unlinked: 'Not linked', identity_review: 'Identity review required', pending_integration: 'Personal email support pending' };

export default function EmployeeIdentity({ employeeId }) {
  const [identity, setIdentity] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [draft, setDraft] = useState({});
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const url = `/employees/${employeeId}/identity`;

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    setAttendance(null);
    api.get(url, config).then(response => {
      if (controller.signal.aborted) return;
      const data = response.data.data;
      setIdentity(data);
      if (data.attendanceStatus === 'linked') api.get(`${url}/attendance`, config).then(response => {
        if (!controller.signal.aborted) setAttendance(response.data.data);
      }).catch(() => { if (!controller.signal.aborted) setAttendance({ status: 'unavailable' }); });
    }).catch(failure => { if (!controller.signal.aborted && ![403,503].includes(failure.status)) setError(failure.message); });
    return () => controller.abort();
  }, [url, refresh]);

  async function save(fields) {
    setSaving(true); setError('');
    try {
      const response = await api.patch(url, { revision: identity.revision, ...fields });
      setIdentity(previous => ({ ...previous, ...response.data.data }));
      setEditing(false); setRefresh(value => value + 1);
    } catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  }

  if (!identity) return error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null;
  const details = [
    ['EEP login email', identity.loginEmail], ['Company email', identity.companyEmail], ['Personal email', identity.personalEmail],
    ['Asana account', identity.asanaUserGid ? identity.asanaEmail || 'Linked by Asana ID' : 'Not linked'],
    ['Attendance account', identity.attendanceEmail], ['EEP access', identity.eepApproved ? 'Approved' : 'Approval required'],
    ['Login ownership', identity.loginVerified ? 'Verified' : 'Verification pending'],
    ['Attendance authorization', attendanceLabels[attendance?.status || identity.attendanceStatus] || (attendance?.status === 'unavailable' ? 'Unavailable' : 'Checking status…')],
    ['Attendance OTP', attendance?.verified === true ? 'Verified' : attendance?.verified === false ? 'Not verified' : 'Unavailable'],
  ];
  return <section className="ui-panel" aria-labelledby="linked-accounts-title">
    <div className="ui-panel-header"><h2 id="linked-accounts-title" className="ui-section-title">Linked accounts</h2><div className="flex flex-wrap gap-2"><Button onClick={() => { setDraft({}); setEditing(value => !value); }}>Edit identity</Button><Button onClick={() => setLinking(true)}>Review Asana link</Button>{!identity.eepApproved && <button type="button" className="ui-button ui-button-primary" disabled={saving} onClick={() => save({ approveAccess: true })}>Approve EEP access</button>}</div></div>
    <div className="space-y-4 p-[18px]">
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">{details.map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="break-words">{value || 'Not set'}</dd></div>)}</dl>
    {identity.pendingLoginEmail && <p role="status" className="text-sm text-amber-800">{identity.pendingLoginEmail}: {Date.parse(identity.pendingLoginExpiresAt) > Date.now() ? 'Waiting for Google verification' : 'Verification expired'}</p>}
    {editing && <form className="space-y-3 border-t border-slate-200 pt-4" onSubmit={event => { event.preventDefault(); save(draft); }}>
      <div className="grid gap-3 sm:grid-cols-2">{formFields.map(([key, label]) => <label key={key}><span className="ui-label">{label}</span><input className="ui-field w-full" type="email" value={draft[key] ?? identity[key] ?? ''} onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value }))}/></label>)}</div>
      <p className="text-xs text-slate-500">Login changes require the employee to sign in with the new Google address within 24 hours. Review the existing Attendance binding first.</p>
      <div className="flex flex-wrap gap-2"><button type="submit" className="ui-button ui-button-primary" disabled={saving || !Object.keys(draft).length}>Save reviewed changes</button>{identity.attendanceEmail && <button type="button" className="ui-button" disabled={saving} onClick={() => save({ attendanceEmail: identity.attendanceEmail })}>Confirm existing Attendance binding</button>}{identity.pendingLoginEmail && <button type="button" className="ui-button" disabled={saving} onClick={() => save({ pendingLoginEmail: '' })}>Cancel pending login change</button>}</div>
    </form>}
    {error && <Notice tone="danger">{error}</Notice>}
    <details className="border-t border-slate-200 pt-3 text-sm"><summary>Identity history</summary><ul className="mt-2 space-y-2 text-slate-600">{identity.history?.length ? identity.history.map((entry, index) => <li key={`${entry.at}-${index}`}><span className="text-slate-900">{entry.event.replaceAll('_', ' ').toLowerCase()}</span> by {entry.by}, {new Date(entry.at).toLocaleString()}</li>) : <li>No identity changes recorded.</li>}</ul></details>
    </div>
    <AsanaSyncPanel isOpen={linking} onClose={() => setLinking(false)} initialEmployeeId={employeeId} onSyncSuccess={() => setRefresh(value => value + 1)}/>
  </section>;
}
