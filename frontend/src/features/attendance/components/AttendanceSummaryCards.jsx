import { Users, UserCheck, CircleDashed, Clock3, LogOut } from 'lucide-react';

export default function AttendanceSummaryCards({summary}) {
 if(!summary)return null;
 const cards=[['Total employees',summary.totalEmployees,'Selected roster',Users,'text-slate-600 bg-slate-100'],['With a record',summary.recorded,'Recorded on this date',UserCheck,'text-emerald-700 bg-emerald-50'],['No record',summary.noRecord,'Not an absence',CircleDashed,'text-slate-500 bg-slate-100'],['Late arrivals',summary.late,'As marked in attendance',Clock3,'text-amber-700 bg-amber-50'],['Checked out',summary.checkedOut,'Completed checkouts',LogOut,'text-blue-700 bg-blue-50']];
 return <div className="metric-strip">{cards.map(([title,value,caption,Icon,tone])=><div key={title} className=""><div className="flex items-start justify-between gap-2"><span className="text-xs font-medium text-slate-500">{title}</span><span className={`rounded-lg p-2 ${tone}`}><Icon className="h-4 w-4"/></span></div><p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{value ?? '—'}</p><p className="mt-1 hidden text-[11px] text-slate-500 sm:block">{caption}</p></div>)}</div>;
}
