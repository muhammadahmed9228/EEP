import { useEffect, useState } from 'react';
import api from '../../../shared/services/api';
import { Button } from '../../../shared/components/DesignSystem';
export default function AttendanceIdentityProof() {
  const [data,setData]=useState(null),[code,setCode]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [sendAfter,setSendAfter]=useState(0),[verifyAfter,setVerifyAfter]=useState(0),[now,setNow]=useState(Date.now);
  const [verified,setVerified]=useState(false);
  useEffect(()=>{let active=true;api.get('/attendance-identity/me').then(result=>{if(active)setData(result.data.data);}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(()=>{
    if (Math.max(sendAfter,verifyAfter)<=now) return;
    const timer=setTimeout(()=>setNow(Date.now()),1000);
    return ()=>clearTimeout(timer);
  },[sendAfter,verifyAfter,now]);
  async function submit(requestCode) {
    setBusy(true);
    const wait = seconds => {
      const timestamp = Date.now();
      setNow(timestamp);
      (requestCode ? setSendAfter : setVerifyAfter)(timestamp + seconds * 1000);
    };
    try {
      const response = await api.post('/attendance-identity/me/proof', requestCode ? {requestCode:true} : {otp:code});
      const result = response.data.data;
      setCode('');
      setMessage(result.message);
      if (requestCode) wait(result.retryAfterSeconds || 60);
      else setVerified(true);
    } catch (error) {
      if (error.status === 429) wait(error.data?.retryAfterSeconds || 60);
      setMessage(!requestCode && error.status === 400
        ? 'The code is invalid or expired. Check the latest email or request a new code.'
        : error.message);
    } finally {
      setBusy(false);
    }
  }
  if(!data)return null;
  const sendWait=Math.max(0,Math.ceil((sendAfter-now)/1000));
  const verifyWait=Math.max(0,Math.ceil((verifyAfter-now)/1000));
  const status=data.status.replaceAll('_',' ');
  if(!data.pendingEmail)return <p className="break-words text-xs text-slate-500">Your Attendance identity: {data.email}, {status}</p>;
  return <section className="ui-panel">
    <div className="ui-panel-header">
      <h2 className="ui-section-title">Confirm your new Attendance email</h2>
      <p className="break-words text-xs text-slate-500">Current: {data.email}, {status}</p>
    </div>
    <div className="space-y-3 p-[18px] text-sm">
      {!verified&&<>
        <p className="max-w-[80ch] break-words">Verify {data.pendingEmail} by {new Date(data.pendingEmailExpiresAt).toLocaleString()}. Enter the latest code, then ask HR to confirm the change.</p>
        <div className="flex flex-wrap items-end gap-2">
          <Button disabled={busy||sendWait>0} onClick={()=>submit(true)}>{sendWait ? `Send again in ${sendWait}s` : 'Send verification code'}</Button>
          <label><span className="ui-label">Verification code</span><input className="ui-field w-32 tabular-nums" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/></label>
          <Button variant="primary" disabled={busy||verifyWait>0||!/^\d{6}$/.test(code)} onClick={()=>submit(false)}>{verifyWait ? `Verify again in ${verifyWait}s` : 'Verify mailbox'}</Button>
        </div>
        <p className="text-xs text-slate-500">If your code expires, request a new one. If the deadline passes, ask HR to start a new request.</p>
      </>}
      {message&&<p role="status">{message}</p>}
    </div>
  </section>;
}
