import Modal from '../../../shared/components/Modal';
import Disclosure from '../../../shared/components/Disclosure';
import { useEffect, useState } from 'react';
import api from '../../../shared/services/api';
import { Button } from '../../../shared/components/DesignSystem';
import AttendanceStatusBadge from '../../attendance/components/AttendanceStatusBadge';

const base = '/attendance-access';
const actionLabels = {
  map: 'Link existing Attendance account',
  authorize: 'Authorize Attendance access',
  renew: 'Renew access approval',
  activate: 'Restore Attendance access',
  deactivate: 'Disable Attendance access',
  revoke: 'Revoke access approval',
  'replace-start': 'Start email change',
  'replace-confirm': 'Confirm verified email change',
};
const accessBadges = {
  active: ['Authorized', 'success'],
  verification_pending: ['Login verification pending', 'info'],
  pending_approval: ['Approval pending', 'warning'],
  not_registered: ['Not registered', 'neutral'],
  replacement_pending: ['Email change pending', 'info'],
  identity_review: ['Identity review required', 'warning'],
  inactive: ['Disabled', 'neutral'],
  revoked: ['Revoked', 'danger'],
};
const proofStates = {
  none: ['No email change pending', 'neutral', 'Choose Start email change to reserve a new address.'],
  pending: ['Awaiting mailbox verification', 'info', 'Ask the employee to request a code from their Attendance page and verify the reserved email. Refresh verification when they finish.'],
  verified: ['Mailbox verified', 'success', 'Choose Confirm verified email change before either deadline passes. The employee will need to sign in to Attendance again.'],
  proof_expired: ['Verification proof expired', 'warning', 'Ask the employee to request a new code on their Attendance page and verify again. Refresh verification before confirming.'],
  expired: ['Email change expired', 'warning', 'Choose Start email change to open a new request. The employee must verify the mailbox again.'],
  cancelled: ['Email change cancelled', 'neutral', 'Review the employee’s Attendance access before starting a new change.'],
  completed: ['Email change completed', 'success', 'The employee can sign in using the new Attendance email.'],
};
const deadlineFormat = new Intl.DateTimeFormat('en-PK', {
  day:'numeric', month:'short', hour:'numeric', minute:'2-digit', timeZone:'Asia/Karachi',
});

function AccessBadge({ status }) {
  const [label, tone] = accessBadges[status] || ['Status unavailable', 'neutral'];
  return <AttendanceStatusBadge value={label} tone={tone} kind="access"/>;
}

function VerificationPanel({ available, mailbox, error, busy, onRefresh }) {
  const [label, tone, help] = proofStates[mailbox?.status] ||
    (!available ? ['Verification unavailable', 'neutral', 'Mailbox status requires a linked Attendance account and verification support.'] :
      error ? ['Could not check verification', 'warning', error] : ['Checking verification…', 'neutral', '']);
  const deadlines = [
    ['Email change deadline', mailbox?.pendingExpiresAt],
    ['Verification proof deadline', mailbox?.proofExpiresAt],
  ].filter(([, value]) => value);
  return <section aria-label="Mailbox verification" className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-semibold text-slate-900">Mailbox verification</h4>
      {available&&<Button disabled={busy} onClick={onRefresh}>Refresh verification</Button>}
    </div>
    <div role="status" className="space-y-2">
      <AttendanceStatusBadge value={label} tone={tone} kind="access"/>
      {help&&<p className="text-sm text-slate-700">{help}</p>}
    </div>
    {(mailbox?.reservedEmail||deadlines.length>0)&&<dl className="grid gap-2 text-xs sm:grid-cols-2">
      {mailbox?.reservedEmail&&<div className="min-w-0 sm:col-span-2"><dt className="text-slate-500">Reserved email</dt><dd className="break-all font-medium text-slate-900">{mailbox.reservedEmail}</dd></div>}
      {deadlines.map(([name,value])=><div key={name}><dt className="text-slate-500">{name}</dt><dd className="font-medium text-slate-900"><time dateTime={value}>{deadlineFormat.format(new Date(value))} PKT</time></dd></div>)}
    </dl>}
  </section>;
}
export default function AttendanceV2() {
  const [data,setData] = useState(null), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const [search,setSearch] = useState(''), [selected,setSelected] = useState(''), [action,setAction] = useState('map');
  const [remoteId,setRemoteId] = useState(''), [email,setEmail] = useState(''), [reason,setReason] = useState('');
  const [checked,setChecked] = useState([]);
  const [intent,setIntent] = useState(null), [outcome,setOutcome] = useState(null), [bulk,setBulk] = useState([]);
  const [proof,setProof] = useState(null), [proofError,setProofError] = useState(''), [proofRefresh,setProofRefresh] = useState(0);
  async function load() { setBusy(true);setChecked([]);setIntent(null); try {setData((await api.get(base)).data.data);setChecked([]);setIntent(null);setError('');}catch(e){setError(e.message);}finally{setBusy(false);} }
  useEffect(()=>{load();},[]);
  const row = data?.rows.find(item=>item.employee.id===selected);
  const remote = action==='map' ? data?.identities?.find(item=>item.employeeId===remoteId) : row?.attendance;
  const verifyAvailable = data?.capabilities?.verificationStatus === true && row?.reconciled === true;
  const showVerification = Boolean(row?.attendance?.pendingEmail || action.startsWith('replace-'));
  useEffect(() => {
    if (!selected || !verifyAvailable || !showVerification) return;
    const controller = new AbortController();
    api.get(base+'/v2/verification/'+selected, {signal:controller.signal}).then(response => {
      if (!controller.signal.aborted) setProof({ employeeId:selected, refresh:proofRefresh, rosterTime:data?.retrievedAt, data:response.data.data });
    }).catch(error => {
      if (!controller.signal.aborted) setProofError(error.message);
    });
    return () => controller.abort();
  }, [selected, verifyAvailable, showVerification, proofRefresh, data?.retrievedAt]);
  const mailbox = proof?.employeeId===selected && proof.refresh===proofRefresh && proof.rosterTime===data?.retrievedAt ? proof.data : null;
  useEffect(() => {
    if (!mailbox?.pendingExpiresAt || !['pending','verified','proof_expired'].includes(mailbox.status)) return;
    const pendingEnd = Date.parse(mailbox.pendingExpiresAt);
    const proofEnd = mailbox.status !== 'proof_expired' && mailbox.proofExpiresAt ? Date.parse(mailbox.proofExpiresAt) : Infinity;
    const timer = setTimeout(() => setProof(current => current?.data===mailbox ? {
      ...current, data:{...mailbox, canConfirm:false, status:pendingEnd<=proofEnd?'expired':'proof_expired'},
    } : current), Math.max(0,Math.min(proofEnd,pendingEnd)-Date.now()));
    return () => clearTimeout(timer);
  }, [mailbox]);
  const canConfirm = !proofError && verifyAvailable && mailbox?.canConfirm === true &&
    mailbox.accessVersion === remote?.accessVersion && mailbox.reservedEmail === remote?.pendingEmail;
  function refreshProof() {
    setProof(null);
    setProofError('');
    setProofRefresh(value => value + 1);
    setIntent(null);
  }
  const eligible = data?.rows.filter(item=>item.eligible&&!item.pending.length) || [];
  function review() {
    const payload={employeeId:selected,action,expectedVersion:remote?.accessVersion||0,reason:reason.trim(),requestId:'eep-v2-'+crypto.randomUUID(),...(action==='map'?{attendanceEmployeeId:remoteId}:{}),...(['authorize','replace-start'].includes(action)?{email:canonical(email)}:{})};
    setIntent(payload);setOutcome(null);
  }
  async function send(payload) {
    setBusy(true);setError('');try {const result=(await api.post(base+'/v2/operations',payload)).data.data;setOutcome(result);if(result.state==='completed'||result.state==='conflict'){refreshProof();await load();}}catch(e){setError(e.message);if(e.status===409){refreshProof();await load();}}finally{setBusy(false);}
  }
  async function retry(id) {setBusy(true);try{setOutcome((await api.post(base+'/operations/'+id+'/retry')).data.data);await load();}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function bulkSend() {
    setBusy(true);const outcomes=[], unresolved=[];
    for(const payload of bulk){try{const result=(await api.post(base+'/v2/operations',payload)).data.data;outcomes.push(result);if(['pending','uncertain'].includes(result.state))unresolved.push(payload);}catch(e){outcomes.push({state:'uncertain',message:e.message,id:payload.requestId});unresolved.push(payload);}}
    setOutcome({state:'batch_results',message:outcomes.map(item=>item.id+' / '+item.state).join('\n')});setBulk(unresolved);await load();setBusy(false);
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto text-lg font-semibold">Attendance identities and access</h2>
      <Button disabled={busy} onClick={load}>Refresh</Button>
    </div>
    {error&&<p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    <div className="flex flex-wrap items-center gap-3">
      <input aria-label="Search Attendance identities" type="search" className="ui-field w-full sm:w-auto" placeholder="Search name or email" value={search} onChange={e=>{setSearch(e.target.value);setChecked([]);setBulk([]);}}/>
      {data?.capabilities&&<p className="text-xs text-slate-600">
        {data.capabilities.personalEmail ? 'Use a company email or personal Gmail.' : 'Personal Gmail is currently disabled. Use a company email.'}
      </p>}
    </div>
    <div className="flex flex-wrap items-center gap-3 text-sm"><label><input type="checkbox" disabled={busy} checked={checked.length>0&&eligible.filter(item=>item.attendance&&(item.employee.name+' '+item.employee.email).toLowerCase().includes(search.toLowerCase())).every(item=>checked.includes(item.employee.id))} onChange={event=>{setChecked(event.target.checked?eligible.filter(item=>item.attendance&&(item.employee.name+' '+item.employee.email).toLowerCase().includes(search.toLowerCase())).map(item=>item.employee.id):[]);setBulk([]);}}/> Select eligible filtered employees</label><span>{checked.length} selected ? selection clears on search or refresh</span></div>
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table role="table" className="responsive-records w-full text-left text-sm">
        <thead role="rowgroup" className="bg-slate-50 text-xs text-slate-600"><tr role="row">{['Select','Employee','Permanent association','Attendance email','Access','Review'].map(label=><th role="columnheader" scope="col" key={label} className="px-3 py-2.5">{label}</th>)}</tr></thead>
        <tbody role="rowgroup" className="divide-y divide-slate-100">
          {data?.rows.filter(item=>(item.employee.name+' '+item.employee.email).toLowerCase().includes(search.toLowerCase())).map(item=><tr role="row" key={item.employee.id}>
            <td role="cell" data-label="Select" className="p-3"><input type="checkbox" aria-label={'Select '+item.employee.name} disabled={busy||!item.eligible||!item.attendance||!!item.pending.length} checked={checked.includes(item.employee.id)} onChange={e=>{const value=e.target.checked;setChecked(previous=>value?[...new Set([...previous,item.employee.id])]:previous.filter(id=>id!==item.employee.id));setBulk([]);}}/></td>
            <td role="cell" className="record-main p-3"><span className="font-medium">{item.employee.name}</span><span className="block text-xs text-slate-500">{item.employee.id}</span></td>
            <td role="cell" data-label="Association" className="p-3"><AttendanceStatusBadge kind="access" value={item.reconciled?'Reviewed':item.attendance?'Review required':'Not linked'} tone={item.reconciled?'success':item.attendance?'warning':'neutral'}/></td>
            <td role="cell" data-label="Attendance email" className="p-3">
              <span className="break-all">{item.attendance?.email||'Not set'}</span>
              {item.attendance?.email&&<span className="block text-xs text-slate-500">{item.attendance.email.endsWith('@gmail.com')?'Personal Gmail':'Company email'}</span>}
              {item.attendance?.pendingEmail&&<p className="mt-1 break-all text-xs text-slate-500">Reserved: {item.attendance.pendingEmail}</p>}
            </td>
            <td role="cell" data-label="Access" className="space-y-1 p-3">
              <AccessBadge status={item.status}/>
              {item.exclusionReason&&<p className="text-xs text-amber-800">{item.exclusionReason}</p>}
              {item.pending.map(op=><Button key={op.id} disabled={busy} onClick={()=>retry(op.id)}>Retry: {actionLabels[op.action]||'Attendance operation'}</Button>)}
            </td>
            <td role="cell" className="record-full p-3"><Button onClick={()=>{setSelected(item.employee.id);refreshProof();setOutcome(null);setEmail(item.attendance?.email||'');setRemoteId(item.attendance?.employeeId||'');}}>Review</Button></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <Modal isOpen={!!row} onClose={()=>{if(!busy){setSelected('');setIntent(null);}}} title={row?'Review '+row.employee.name:'Attendance review'} size="lg">{row&&<section className="space-y-4">
      <header className="space-y-1">
        <h3 className="text-base font-semibold">Review {row.employee.name}</h3>
        <p className="text-sm text-slate-600">Confirm who owns the Attendance history. Pending and retired addresses stay reserved to their owner.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
          <span>Attendance action</span>
          <select aria-label="Attendance action" className="ui-field block w-full font-normal" value={action} disabled={busy} onChange={e=>{setAction(e.target.value);refreshProof();}}>
            {Object.entries(actionLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {action==='map'&&<label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
          <span>Attendance account to link</span>
          <select aria-label="Attendance identity to associate" className="ui-field block w-full font-normal" value={remoteId} onChange={e=>{setRemoteId(e.target.value);setIntent(null);}}>
            <option value="">Choose the reviewed account</option>
            {data.identities.map(item=><option key={item.employeeId} value={item.employeeId}>{item.email} / {item.employeeId} {item.employeeRef?'(associated)':''}</option>)}
          </select>
        </label>}
        {['authorize','replace-start'].includes(action)&&<label className="min-w-0 space-y-1 text-sm font-medium text-slate-700">
          <span>{action==='replace-start'?'New Attendance email':'Attendance email'}</span>
          <input type="email" className="ui-field block w-full font-normal" value={email} onChange={e=>{setEmail(e.target.value);setIntent(null);}}/>
          {email.trim()&&<span className="block break-all text-xs font-normal text-slate-500">Address to save: {canonical(email)}</span>}
        </label>}
      </div>
      {showVerification&&<VerificationPanel available={verifyAvailable} mailbox={mailbox} error={proofError} busy={busy} onRefresh={()=>{refreshProof();load();}}/>}
      <label className="block space-y-1 text-sm font-medium text-slate-700">
        <span>Reason (required)</span>
        <textarea className="ui-field block min-h-20 w-full resize-y font-normal" maxLength={500} value={reason} onChange={e=>{setReason(e.target.value);setIntent(null);}}/>
      </label>
      {intent&&<div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <p className="font-medium">{actionLabels[intent.action]}</p>
        <p className="mt-1 break-all text-slate-600">{intent.email||remote?.email} · Reviewed version {intent.expectedVersion}</p>
      </div>}
      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {intent&&<Button disabled={busy} onClick={()=>setIntent(null)}>Back to edit</Button>}
        <Button variant="primary" disabled={busy||!reason.trim()||(action==='map'&&!remoteId)||(action==='replace-confirm'&&!canConfirm)||(['authorize','replace-start'].includes(action)&&!email.trim())} onClick={()=>intent?send(intent):review()}>
          {intent?'Confirm reviewed action':'Review action'}
        </Button>
      </div>
    </section>}</Modal>
    {outcome&&<pre role="status" className="whitespace-pre-wrap break-all text-xs">{outcome.state} {outcome.message||''}</pre>}
    <Disclosure desktopOpen title="Bulk approvals" className="min-w-0"><label className="block text-sm">Bulk approval reason<input className="ui-field ml-2" value={reason} maxLength={500} onChange={e=>{setReason(e.target.value);setBulk([]);}}/></label>
    <div className="flex flex-wrap gap-2"><button className="ui-button" disabled={busy||!checked.length||!reason.trim()} onClick={()=>setBulk(eligible.filter(item=>checked.includes(item.employee.id)&&item.attendance).map(item=>({employeeId:item.employee.id,action:'authorize',email:item.attendance.email,expectedVersion:item.attendance.accessVersion,reason:reason.trim(),requestId:'eep-v2-bulk-'+crypto.randomUUID()})))}>Review eligible approvals</button>{bulk.length>0&&<><p className="text-xs">{bulk.map(item=>data.rows.find(row=>row.employee.id===item.employeeId)?.employee.name+' / '+item.employeeId+' / '+item.email).join('; ')}</p><button className="ui-button ui-button-primary" disabled={busy} onClick={bulkSend}>Confirm {bulk.length} approvals</button></>}</div></Disclosure>
    <Disclosure title="Operation history"><History refresh={outcome}/></Disclosure>
  </section>;
}
function canonical(value) {const [local='',domain='']=value.trim().toLowerCase().split('@');return domain==='gmail.com'?local.split('+')[0].replaceAll('.','')+'@gmail.com':value.trim().toLowerCase();}
function History({refresh}) {const [rows,setRows]=useState([]);useEffect(()=>{let active=true;api.get(base+'/history',{params:{page:1,limit:20}}).then(result=>{if(active)setRows(result.data.data.operations);}).catch(()=>{});return()=>{active=false;};},[refresh]);return <ul className="text-xs">{rows.map(row=><li key={row.id}>{actionLabels[row.action]||'Attendance operation'} / {row.email} / {row.state} / {new Date(row.createdAt).toLocaleString()}</li>)}</ul>;}
