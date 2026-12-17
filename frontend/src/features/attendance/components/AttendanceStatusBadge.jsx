export default function AttendanceStatusBadge({value,kind='attendance'}) {
 if (!value) return <span className="text-slate-400">—</span>;
 const v=String(value).toLowerCase();
 const tone=v==='checked in'?'bg-emerald-50 text-emerald-700 ring-emerald-600/10':v==='checked out'?'bg-blue-50 text-blue-700 ring-blue-600/10':v==='on-site'?'bg-sky-50 text-sky-700 ring-sky-600/10':v==='work-from-home'?'bg-violet-50 text-violet-700 ring-violet-600/10':v.includes('late')||v.includes('early')||v.includes('linked')?'bg-amber-50 text-amber-800 ring-amber-600/10':'bg-slate-100 text-slate-600 ring-slate-500/10';
 return <span className={`inline-flex max-w-full items-center rounded-md px-2 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset ${tone}`} title={kind==='attendance'&&v.includes('linked')?'This account does not have a company email that can be matched to attendance. Contact HR.':undefined}>{value}</span>;
}
