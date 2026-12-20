import { useEffect, useState } from 'react';
import api from '../../../shared/services/api';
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
  return <section className="ui-panel space-y-3 p-4">
    <h2 className="font-semibold">Your Attendance identity</h2>
    <p className="text-sm">{data.email} / {data.status.replaceAll('_',' ')}</p>
    {data.pendingEmail&&!verified&&<>
      <p className="break-words text-sm">Verify {data.pendingEmail} by {new Date(data.pendingEmailExpiresAt).toLocaleString()}. Enter the latest code, then ask HR to confirm the change.</p>
      <p className="text-xs text-slate-600">If your code expires, request a new one. If the email change deadline passes, ask HR to start a new request.</p>
      <button className="ui-button" disabled={busy||sendWait>0} onClick={()=>submit(true)}>{sendWait ? `Send again in ${sendWait}s` : 'Send verification code'}</button>
      <label className="block text-sm">Verification code<input className="ui-field ml-2" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/></label>
      <button className="ui-button ui-button-primary" disabled={busy||verifyWait>0||!/^\d{6}$/.test(code)} onClick={()=>submit(false)}>{verifyWait ? `Verify again in ${verifyWait}s` : 'Verify mailbox'}</button>
    </>}
    {message&&<p role="status" className="text-sm">{message}</p>}
  </section>;
}
