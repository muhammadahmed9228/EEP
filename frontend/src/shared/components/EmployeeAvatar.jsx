import { useState } from 'react';
const tones=['bg-blue-100 text-blue-700','bg-violet-100 text-violet-700','bg-emerald-100 text-emerald-700','bg-amber-100 text-amber-700','bg-rose-100 text-rose-700'];
export default function EmployeeAvatar({name='',src,size='h-9 w-9'}) {
 const [failedSrc,setFailedSrc]=useState(null); const initials=name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'?';
 const tone=tones[[...name].reduce((sum,c)=>sum+c.charCodeAt(0),0)%tones.length];
 return src&&src!==failedSrc?<img key={src} src={src} alt={`${name} profile`} referrerPolicy="no-referrer" onError={()=>setFailedSrc(src)} className={`${size} shrink-0 rounded-full object-cover ring-1 ring-slate-200`}/>:<span role="img" aria-label={`${name || 'Employee'} initials`} className={`${size} ${tone} grid shrink-0 place-items-center rounded-full text-xs font-semibold`}>{initials}</span>;
}
