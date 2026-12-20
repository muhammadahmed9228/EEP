export default function AttendanceStatusBadge({value,kind='attendance',tone:statusTone}) {
 if (!value) return <span className="text-slate-400">—</span>;
 const v=String(value).toLowerCase();
 const tones = {
   success:'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
   info:'bg-blue-50 text-blue-700 ring-blue-600/10',
   warning:'bg-amber-50 text-amber-800 ring-amber-600/10',
   danger:'bg-red-50 text-red-700 ring-red-600/10',
   neutral:'bg-slate-100 text-slate-600 ring-slate-500/10',
 };
 const tone=tones[statusTone] || (v==='checked in'?tones.success:v==='checked out'?tones.info:v==='on-site'?'bg-sky-50 text-sky-700 ring-sky-600/10':v==='work-from-home'?'bg-violet-50 text-violet-700 ring-violet-600/10':v.includes('late')||v.includes('early')||v.includes('linked')?tones.warning:tones.neutral);
 return <span className={`inline-flex max-w-full items-center rounded-md px-2 py-1 text-[11px] font-semibold leading-tight ring-1 ring-inset ${tone}`} title={kind==='attendance'&&v==='attendance not linked'?'HR needs to link an approved Attendance email. Personal Gmail is supported when enabled.':undefined}>{value}</span>;
}
