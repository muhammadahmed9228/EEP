import Disclosure from '../../../shared/components/Disclosure';
import AttendanceV2 from './AttendanceV2';
import ActionMenu from '../../../shared/components/ActionMenu';
import {useEffect,useMemo,useRef,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {Button,EmptyState,Field,FormActions,Metric,Notice,SearchField,Segmented,StatusBadge,TableSkeleton} from '../../../shared/components/DesignSystem';
import Pagination from '../../../shared/components/Pagination';
import EmployeeAvatar from '../../../shared/components/EmployeeAvatar';
import Modal from '../../../shared/components/Modal';
import {loadAttendanceAccess,loadAccessHistory,submitAccessOperation,submitAccessBulk,retryAccessOperation} from '../services/attendanceAccessService';
const labels={active:['Authorized','success'],verification_pending:['Verification pending','info'],pending_approval:['Pending approval','warning'],not_registered:['Not registered','warning'],inactive:['Disabled','neutral'],revoked:['Revoked','danger'],unlinked:['Not linked','neutral'],identity_review:['Identity review required','warning'],pending_integration:['Gmail unavailable in this setup','neutral']};
const operationTones={completed:'success',pending:'warning',uncertain:'warning',failed:'danger',conflict:'danger'};
const key=()=>`eep-${crypto.randomUUID()}`;
function actions(row){const a=row.attendance,s=row.status;if(row.pending?.length||['unlinked','identity_review'].includes(s))return [];const list=[];if(row.eligible)list.push(['approve','Authorize']);if(s==='revoked'&&row.employee.status==='active')list.push(['renew','Renew approval']);if(s==='inactive'&&a?.approved&&row.employee.status==='active')list.push(['activate','Activate']);if(a?.active)list.push(['deactivate','Deactivate']);if(a&&s!=='revoked')list.push(['revoke','Revoke']);return list;}
export default function AttendanceAccess(){
 const [data,setData]=useState(null),[history,setHistory]=useState(null),[error,setError]=useState(''),[historyError,setHistoryError]=useState(''),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[view,setView]=useState('directory');
 const [search,setSearch]=useState(''),[department,setDepartment]=useState(''),[account,setAccount]=useState('all'),[status,setStatus]=useState(''),[verified,setVerified]=useState(''),[page,setPage]=useState(1),[historyPage,setHistoryPage]=useState(1),[historyEmployee,setHistoryEmployee]=useState(''),[selected,setSelected]=useState([]),[dialog,setDialog]=useState(null),[reason,setReason]=useState(''),[results,setResults]=useState(null),[notice,setNotice]=useState('');const current=useRef(0);
 const refresh=async()=>{const n=++current.current;setLoading(true);setError('');try{const r=await loadAttendanceAccess();if(n===current.current){setData(r);setSelected([]);}}catch(e){if(n===current.current)setError(e.message||'Attendance access is unavailable');}finally{if(n===current.current)setLoading(false);}};
 const refreshHistory=async(p=historyPage,employeeId=historyEmployee)=>{setHistoryError('');try{setHistory(await loadAccessHistory({page:p,limit:20,...(employeeId?{employeeId}:{})}));}catch(e){setHistoryError(e.message||'Could not load access history');}};
 useEffect(()=>{refresh();refreshHistory(1);return()=>{current.current++;};},[]);
 const rows=useMemo(()=>data?.rows||[],[data]);const depts=[...new Set(rows.map(r=>r.employee.department).filter(Boolean))].sort();
 const filtered=rows.filter(r=>(!search||`${r.employee.name} ${r.employee.email}`.toLowerCase().includes(search.toLowerCase()))&&(!department||r.employee.department===department)&&(account==='all'||r.employee.status===account)&&(!status||r.status===status)&&(verified===''||(r.attendance&&String(r.attendance.verified)===verified)));
 const eligible=rows.filter(r=>r.eligible&&!r.pending?.length);const selectedRows=rows.filter(r=>selected.includes(r.employee.id)&&r.eligible&&!r.pending?.length);const pages=Math.max(1,Math.ceil(filtered.length/10));
 const counts=[['Active employees',rows.filter(r=>r.employee.status==='active').length],['Eligible',eligible.length],['Authorized',rows.filter(r=>r.attendance?.approved&&r.attendance?.active).length],['Pending approval',rows.filter(r=>['not_registered','pending_approval'].includes(r.status)).length],['Disabled / revoked',rows.filter(r=>['inactive','revoked'].includes(r.status)).length],['Identity review',rows.filter(r=>['unlinked','identity_review'].includes(r.status)).length]];
 const change=(setter,value)=>{setter(value);setPage(1);setSelected([]);};
 const openSingle=(row,action,label)=>{setResults(null);setReason('');setDialog({type:'single',row,action,label,requestId:key()});};
 const openBulk=()=>{setResults(null);setReason('');setDialog({type:'bulk',rows:selectedRows,requestId:key()});};
 const submit=async()=>{if(!reason.trim()||busy)return;const submittedReason=dialog.lockedReason||reason.trim();if(!dialog.lockedReason)setDialog(d=>({...d,lockedReason:submittedReason}));setBusy(true);setError('');try{if(dialog.type==='single'){const r=await submitAccessOperation({employeeId:dialog.row.employee.id,action:dialog.action,expectedVersion:dialog.row.attendance?.accessVersion??0,reason:submittedReason,requestId:dialog.requestId});setResults([{name:dialog.row.employee.name,operation:r}]);}else{const out=[];for(let i=0;i<dialog.rows.length;i+=20){const batch=dialog.rows.slice(i,i+20);const r=await submitAccessBulk({items:batch.map(x=>({employeeId:x.employee.id,expectedVersion:x.attendance?.accessVersion??0})),reason:submittedReason,requestId:`${dialog.requestId}:${Math.floor(i/20)}`});out.push(...r.results.map(x=>({...x,name:batch.find(y=>y.employee.id===x.employeeId)?.employee.name})));}setResults(out);}setSelected([]);await Promise.all([refresh(),refreshHistory(1)]);}catch(e){if(e.status===409){setDialog(null);await refresh();setNotice('Attendance status changed. Review the refreshed state before making another decision.');}else setError(`${e.message||'Request did not complete'}. The outcome may be uncertain. Open access history before submitting a new decision.`);}finally{setBusy(false);}};
 const retry=async(id)=>{setBusy(true);try{await retryAccessOperation(id);await Promise.all([refresh(),refreshHistory(historyPage)]);}catch(e){setHistoryError(e.message||'Retry failed');}finally{setBusy(false);}};
 if (data?.capabilities?.version === 2) return <AttendanceV2/>;
 const showHistory=(employeeId)=>{setView('history');setHistoryEmployee(employeeId);setHistoryPage(1);refreshHistory(1,employeeId);};
 const clearFilters=()=>{setSearch('');setDepartment('');setAccount('all');setStatus('');setVerified('');setPage(1);setSelected([]);};
 const hasFilters=Boolean(search||department||account!=='all'||status||verified);
 const historyPages=Math.max(1,history?.pagination?.totalPages||1);
 const count=(test)=>results.filter(test).length;
 return (
  <div className="space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
     <h2 className="ui-section-title">Attendance access</h2>
     <p className="text-xs text-slate-500">Who can sign in to the 9Xero Attendance system. {data?.retrievedAt?`Synced ${new Date(data.retrievedAt).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}.`:'Not synced yet.'}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
     <Segmented label="Attendance access views" value={view} onChange={id=>id==='history'?showHistory(''):setView(id)} options={[{value:'directory',label:'Access status'},{value:'history',label:'Access history'}]}/>
     <Button onClick={refresh} disabled={loading||busy}><RefreshCw className={`h-3.5 w-3.5 ${loading?'animate-spin':''}`}/>Refresh</Button>
    </div>
   </div>
   {notice&&<div role="status"><Notice tone="info">{notice}</Notice></div>}
   {error&&<Notice tone="warning">{error}{data&&' Previously retrieved statuses may be out of date.'}</Notice>}

   {view==='directory'&&!data&&loading&&<div className="ui-panel"><TableSkeleton label="Loading access statuses"/></div>}
   {view==='directory'&&data&&<>
    <div className="metric-strip">{counts.map(([label,value])=><Metric key={label} label={label} value={value}/>)}</div>
    <div className="ui-panel">
     <div className="ui-toolbar">
      <SearchField label="Search employees" className="w-full sm:w-56" value={search} onChange={e=>change(setSearch,e.target.value)} placeholder="Name or email"/>
      <Disclosure desktopOpen title="Filters" className="w-full sm:w-auto">
       <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Department" className="ui-field" value={department} onChange={e=>change(setDepartment,e.target.value)}><option value="">All departments</option>{depts.map(d=><option key={d}>{d}</option>)}</select>
        <select aria-label="EEP account" className="ui-field" value={account} onChange={e=>change(setAccount,e.target.value)}><option value="all">All accounts</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        <select aria-label="Attendance access" className="ui-field" value={status} onChange={e=>change(setStatus,e.target.value)}><option value="">All access states</option>{Object.entries(labels).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}</select>
        <select aria-label="OTP verification" className="ui-field" value={verified} onChange={e=>change(setVerified,e.target.value)}><option value="">Any verification</option><option value="true">Verified</option><option value="false">Not verified</option></select>
        {hasFilters&&<Button variant="ghost" onClick={clearFilters}>Clear filters</Button>}
       </div>
      </Disclosure>
     </div>
     <div className="ui-toolbar bg-slate-50 text-sm">
      <span className="px-1 text-slate-600">{selectedRows.length} eligible selected</span>
      <Button variant="ghost" onClick={()=>setSelected(filtered.filter(r=>r.eligible&&!r.pending?.length).map(r=>r.employee.id))}>Select all eligible</Button>
      <Button variant="primary" className="sm:ml-auto" disabled={!selectedRows.length||busy||loading||!!error} onClick={openBulk}>Authorize selected</Button>
     </div>
     {!filtered.length?<EmptyState title="No employees match these filters" action={hasFilters&&<Button onClick={clearFilters}>Clear filters</Button>}/>:
     <table role="table" className="ui-table responsive-records md:table-fixed">
      <thead role="rowgroup"><tr role="row">
       <th role="columnheader" className="w-12"><span className="sr-only">Select</span></th>
       <th role="columnheader" className="w-[30%]">Employee</th>
       <th role="columnheader">EEP account</th>
       <th role="columnheader" className="w-[24%]">Attendance access</th>
       <th role="columnheader">Email code</th>
       <th role="columnheader" className="hidden xl:table-cell">Updated</th>
       <th role="columnheader" className="w-14"><span className="sr-only">Actions</span></th>
      </tr></thead>
      <tbody role="rowgroup">{filtered.slice((page-1)*10,page*10).map(row=>{
       const [label,tone]=labels[row.status]||['Status unavailable','neutral'];
       return <tr role="row" key={row.employee.id}>
        <td role="cell" data-label="Select"><input aria-label={`Select ${row.employee.name}`} type="checkbox" className="h-4 w-4 accent-slate-900" disabled={!row.eligible||!!row.pending?.length||busy} checked={selected.includes(row.employee.id)} onChange={e=>{const checked=e.target.checked;setSelected(x=>checked?[...new Set([...x,row.employee.id])]:x.filter(id=>id!==row.employee.id));}}/></td>
        <td role="cell" className="record-main"><div className="flex min-w-0 items-center gap-3"><EmployeeAvatar name={row.employee.name} src={row.employee.picture}/><div className="min-w-0"><span className="cell-title block truncate">{row.employee.name}</span><span className="block truncate text-xs text-slate-500" title={row.employee.email}>{row.employee.email}</span></div></div></td>
        <td role="cell" data-label="EEP account"><StatusBadge label={row.employee.status==='active'?'Active':'Inactive'} tone={row.employee.status==='active'?'success':'neutral'}/></td>
        <td role="cell" data-label="Attendance access"><StatusBadge label={label} tone={tone}/>{row.pending?.length>0&&<p className="text-xs text-amber-800">Operation pending review</p>}{row.status==='identity_review'&&<p className="text-xs text-amber-800">Email changed, HR has to confirm it</p>}</td>
        <td role="cell" data-label="Email code">{row.attendance?row.attendance.verified?'Verified':'Not verified':<span className="text-slate-400">—</span>}</td>
        <td role="cell" data-label="Updated" className="hidden xl:table-cell">{row.attendance?.updatedAt?new Date(row.attendance.updatedAt).toLocaleDateString():<span className="text-slate-400">—</span>}</td>
        <td role="cell" className="record-menu text-right"><ActionMenu label={'Access actions for '+row.employee.name} items={[...actions(row).map(([action,label])=>({label,disabled:busy||loading||!!error,danger:['revoke','deactivate'].includes(action),onClick:()=>openSingle(row,action,label)})),{label:'View access history',onClick:()=>showHistory(row.employee.id)}]}/></td>
       </tr>;})}</tbody>
     </table>}
     <Pagination page={page} totalPages={pages} total={filtered.length} limit={10} onPageChange={setPage}/>
    </div>
   </>}

   {view==='history'&&<div className="ui-panel">
    <div className="ui-panel-header">
     <p className="text-xs text-slate-500">EEP records who made each change. The attendance service confirms the integration, not the person.</p>
     {historyEmployee&&<Button onClick={()=>showHistory('')}>Show all employees</Button>}
    </div>
    {historyError&&<div className="p-[18px]"><Notice tone="danger">{historyError}</Notice></div>}
    {!history?.operations?.length?!historyError&&<EmptyState title="No access changes recorded">Authorizing, disabling or revoking access is listed here.</EmptyState>:
    <ul className="divide-y divide-slate-100 text-sm">{history.operations.map(op=><li key={op.id} className="flex flex-wrap items-start justify-between gap-3 px-[18px] py-3">
     <div className="min-w-0">
      <p><span className="font-medium capitalize">{op.action}</span>, {op.email}</p>
      <p className="text-xs text-slate-500">{op.actor?.name||op.actor?.email}, {new Date(op.createdAt).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}. {op.reason}</p>
      <p className="text-xs text-slate-500">{op.before?.status||'Not registered'} → {op.result?.employee?.status||op.result?.outcome||'Not confirmed'}{op.message?`. ${op.message}`:''}</p>
      <p className="text-xs break-all text-slate-400">Request {op.id}</p>
     </div>
     <div className="flex items-center gap-3"><StatusBadge status={op.state} tone={operationTones[op.state]}/>{['pending','uncertain'].includes(op.state)&&<Button disabled={busy} onClick={()=>retry(op.id)}>Retry same request</Button>}</div>
    </li>)}</ul>}
    {history?.operations?.length>0&&historyPages>1&&<div className="flex items-center justify-end gap-2 border-t border-slate-200 px-[18px] py-2 text-xs text-slate-500">
     <span>Page {historyPage} of {historyPages}</span>
     <Button disabled={historyPage<=1} onClick={()=>{setHistoryPage(p=>p-1);refreshHistory(historyPage-1);}}>Previous</Button>
     <Button disabled={historyPage>=historyPages} onClick={()=>{setHistoryPage(p=>p+1);refreshHistory(historyPage+1);}}>Next</Button>
    </div>}
   </div>}

   <Modal isOpen={!!dialog} onClose={()=>!busy&&setDialog(null)} title={dialog?.type==='bulk'?'Review attendance authorization':`${dialog?.label||''} attendance access`} size="lg">{dialog&&<div className="space-y-4 text-sm">
    {dialog.type==='bulk'?<>
     <p><strong className="font-semibold">{dialog.rows.length}</strong> eligible {dialog.rows.length===1?'employee':'employees'} selected.</p>
     <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">{dialog.rows.map(r=><li key={r.employee.id} className="px-3 py-2">{r.employee.name} <span className="text-slate-500">{r.employee.email}</span></li>)}</ul>
     <p className="text-xs text-slate-500">Not included: {rows.filter(r=>r.attendance?.approved&&r.attendance?.active).length} already authorized, {rows.filter(r=>r.employee.status==='inactive').length} with an inactive EEP account, {rows.filter(r=>r.status==='revoked').length} revoked, {rows.filter(r=>['unlinked','identity_review'].includes(r.status)).length} unlinked or needing an identity review.</p>
    </>:<p><strong className="font-semibold">{dialog.row.employee.name}</strong>, {dialog.row.employee.email} (reviewed version {dialog.row.attendance?.accessVersion??0}). {dialog.action==='renew'&&'Renewal does not activate the account. Activation needs a separate review.'}</p>}
    <p className="text-slate-600">Authorization allows attendance sign-in. Deactivation blocks it, and revoking removes the approval. Restored employees may need a new email code. Attendance history never changes.</p>
    <Field label="Reason" required><textarea className="ui-field w-full" maxLength={500} value={reason} disabled={busy||!!results||!!dialog.lockedReason} onChange={e=>setReason(e.target.value)}/></Field>
    {results&&<div role="status" className="space-y-2">
     <p className="font-medium">Authorized {count(r=>r.operation?.result?.outcome==='approved')}, already authorized {count(r=>r.operation?.result?.outcome==='already_approved')}, failed or skipped {count(r=>r.error||['failed','conflict'].includes(r.operation?.state))}, pending or uncertain {count(r=>['pending','uncertain'].includes(r.operation?.state))}.</p>
     <ul className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 px-3 py-2 text-xs">{results.map((r,index)=><li key={index} className="py-1">{r.name||r.employeeId}: {r.operation?.result?.outcome||r.operation?.state||r.error}</li>)}</ul>
    </div>}
    <FormActions><Button disabled={busy} onClick={()=>setDialog(null)}>{results?'Close':'Cancel'}</Button>{!results&&<Button variant={['revoke','deactivate'].includes(dialog.action)?'danger':'primary'} disabled={busy||!reason.trim()||!dialog.rows?.length&&dialog.type==='bulk'} onClick={submit}>{busy?'Processing':dialog.type==='bulk'?`Authorize ${dialog.rows.length}`:dialog.label}</Button>}</FormActions>
   </div>}</Modal>
  </div>
 );
}
