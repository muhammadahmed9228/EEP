import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, KeyRound, Pencil, UserCheck, UserX } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import Loader from "../../../shared/components/Loader";

const date = (value) => value ? new Date(value).toLocaleString() : "Not recorded";
const roleName = (role) => role === "superadmin" ? "CEO" : role === "admin" ? "HR" : "Employee";
const Badge = ({ children, tone = "neutral" }) => (
  <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium ${tone === "green" ? "bg-emerald-50 text-emerald-700" : tone === "amber" ? "bg-amber-50 text-amber-800" : tone === "red" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{children}</span>
);

export default function EmployeeTable({ employees, loading, error, currentUserRole, currentUserId, onEdit, onGenerateInvite, onToggleStatus, onRetry, inviteBusy = false }) {
  const [expandedId, setExpandedId] = useState(null);
  if (loading) return <div className="rounded-xl border bg-white p-8"><Loader label="Loading employees..." /></div>;
  if (error) return <div role="alert" className="rounded-xl border border-red-200 bg-white p-6 text-center text-sm text-red-700">{error}{onRetry && <button type="button" onClick={onRetry} className="ml-3 underline">Try again</button>}</div>;
  if (!employees.length) return <div className="rounded-xl border bg-white p-10 text-center"><p className="text-sm font-semibold">No employees found</p><p className="mt-1 text-xs text-slate-500">Adjust your filters or add an employee.</p></div>;

  const actionStyle = "inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-40";
  return <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] table-fixed text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="w-[32%] px-4 py-3">Employee</th>
            <th className="w-[9%] px-2 py-3">Role</th>
            <th className="w-[15%] px-2 py-3">Login</th>
            <th className="w-[11%] px-2 py-3">Asana</th>
            <th className="w-[11%] px-2 py-3">Status</th>
            <th className="w-[22%] px-3 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {employees.map((emp) => {
            const id = emp.id || emp._id;
            const self = String(id) === String(currentUserId);
            const ceo = currentUserRole === ROLES.SUPERADMIN;
            const manageable = ceo || (currentUserRole === ROLES.ADMIN && emp.role === ROLES.EMPLOYEE);
            const editable = emp.role === ROLES.SUPERADMIN ? ceo && self : manageable;
            const toggleable = manageable && !self && emp.role !== ROLES.SUPERADMIN;
            const active = emp.status === "active";
            const linked = Boolean(emp.asanaUserGid) && emp.asanaSyncStatus !== "Unlinked";
            const ready = emp.passwordSet || emp.googleLinked;
            const setupLabel = !active ? "Disabled" : ready ? "Ready" : emp.inviteStatus === "pending" ? "Invited" : emp.inviteStatus === "expired" ? "Invite expired" : "Not set up";
            const open = expandedId === id;
            return <Fragment key={id}>
              <tr className={`transition-colors hover:bg-slate-50/70 ${open ? "bg-slate-50/70" : ""}`}>
                <td className="px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {emp.picture ? <img src={emp.picture} alt="" referrerPolicy="no-referrer" className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{emp.name?.charAt(0)?.toUpperCase() || "E"}</div>}
                    <div className="min-w-0">
                      <Link to={`/employees/${id}`} title={emp.name} className="block truncate font-semibold text-slate-900 hover:underline">{emp.name}</Link>
                      <p title={emp.email} className="mt-0.5 truncate text-xs text-slate-500">{emp.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-2 py-3 text-xs text-slate-600">{roleName(emp.role)}</td>
                <td className="px-2 py-3"><Badge tone={!active ? "neutral" : ready ? "green" : "amber"}>{setupLabel}</Badge></td>
                <td className="px-2 py-3"><Badge tone={linked ? "green" : "neutral"}>{linked ? "Linked" : "Unlinked"}</Badge></td>
                <td className="px-2 py-3"><Badge tone={active ? "green" : "red"}>{active ? "Active" : "Inactive"}</Badge></td>
                <td className="px-3 py-3 text-right">
                  <div className="inline-flex items-center gap-0.5">
                    {manageable && active && onGenerateInvite && <button type="button" onClick={() => onGenerateInvite(emp)} disabled={inviteBusy} title={ready ? "Reset password" : "Invite employee"} aria-label={`Invite or reset password for ${emp.name}`} className={actionStyle}><KeyRound className="h-4 w-4" /></button>}
                    {editable && <button type="button" onClick={() => onEdit(emp)} title="Edit employee" aria-label={`Edit ${emp.name}`} className={actionStyle}><Pencil className="h-4 w-4" /></button>}
                    {toggleable && <button type="button" onClick={() => onToggleStatus(emp)} title={active ? "Deactivate" : "Activate"} aria-label={`${active ? "Deactivate" : "Activate"} ${emp.name}`} className={actionStyle}>{active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}</button>}
                    <button type="button" onClick={() => setExpandedId(open ? null : id)} aria-expanded={open} aria-controls={`employee-details-${id}`} aria-label={`${open ? "Hide" : "Show"} details for ${emp.name}`} title="More details" className={actionStyle}><ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></button>
                  </div>
                </td>
              </tr>
              {open && <tr id={`employee-details-${id}`}><td colSpan={6} className="bg-slate-50/70 px-5 py-4">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs lg:grid-cols-4">
                  {[
                    ["Department / title", [emp.department, emp.designation].filter(Boolean).join(" · ") || "Not provided"],
                    ["Employee ID", emp.employeeId || "Not provided"],
                    ["Joined", emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString() : "Not provided"],
                    ["Last sign-in", date(emp.lastLoginAt)],
                    ["Login methods", [emp.passwordSet && "Password", emp.googleLinked && "Google"].filter(Boolean).join(" + ") || "Not connected yet"],
                    ["Invite expires", emp.inviteExpiresAt ? date(emp.inviteExpiresAt) : "No outstanding invite"],
                    ["Asana role", emp.role === ROLES.SUPERADMIN ? "CEO (portal role)" : emp.asanaAccountType || "Unknown"],
                    ["Last Asana sync", date(emp.asanaLastSyncedAt)],
                    ["Asana user ID", emp.asanaUserGid || "Not linked"],
                  ].map(([name, value]) => <div key={name}><dt className="text-slate-500">{name}</dt><dd className="mt-1 break-words font-medium text-slate-800">{value}</dd></div>)}
                </dl>
                {active && !ready && <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">{emp.inviteStatus === "pending" ? "Next: share the invite you generated. A replacement link invalidates the previous one." : "Next: generate an invite using the key icon, or ask the employee to sign in with their approved Google account."}</p>}
              </td></tr>}
            </Fragment>;
          })}
        </tbody>
      </table>
    </div>
  </div>;
}
