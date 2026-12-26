import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import ActionMenu from "../../../shared/components/ActionMenu";
import EmployeeAvatar from "../../../shared/components/EmployeeAvatar";
import { Check } from "lucide-react";
import { Button, EmptyState, ErrorState, StatusBadge, TableSkeleton, Tag } from "../../../shared/components/DesignSystem";
import { ROLES } from "../../../shared/constants/roles";

const date = (value) => (value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Not recorded");

const signInMethods = (emp) => [emp.passwordSet && "Password", emp.googleLinked && "Google"].filter(Boolean).join(" and ");

// Label, tone, and the one fact that explains it.
function access(emp) {
  if (emp.status !== "active") return ["Disabled", "neutral", "Account inactive"];
  if (emp.passwordSet || emp.googleLinked) return ["Ready", "success", signInMethods(emp)];
  if (emp.inviteStatus === "pending") return ["Invited", "warning", "Link not used yet"];
  if (emp.inviteStatus === "expired") return ["Invite expired", "danger", "Needs a new link"];
  return ["Not set up", "warning", "No invite sent"];
}

function Role({ role }) {
  if (role === ROLES.SUPERADMIN) return <Tag tone="ink">CEO</Tag>;
  if (role === ROLES.ADMIN) return <Tag tone="brand">HR</Tag>;
  return <span className="text-slate-600">Employee</span>;
}

function Details({ emp }) {
  const facts = [
    ["Employee ID", emp.employeeId || "Not provided"],
    ["Joined", emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString([], { dateStyle: "medium" }) : "Not provided"],
    ["Last sign-in", date(emp.lastLoginAt)],
    ["Login methods", signInMethods(emp) || "Not connected yet"],
    ["Invite expires", emp.inviteExpiresAt ? date(emp.inviteExpiresAt) : "No outstanding invite"],
    ["Asana role", emp.role === ROLES.SUPERADMIN ? "CEO (portal role)" : emp.asanaAccountType || "Unknown"],
    ["Last Asana sync", date(emp.asanaLastSyncedAt)],
    ["Asana user ID", emp.asanaUserGid || "Not linked"],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 py-1 text-sm lg:grid-cols-4">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0">
            <dt className="text-xs text-slate-500">{name}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {emp.status === "active" && !emp.passwordSet && !emp.googleLinked && (
        <p className="mt-3 text-sm text-slate-600">
          {emp.inviteStatus === "pending"
            ? "Next: share the invite you generated. A replacement link cancels the previous one."
            : "Next: choose Invite employee from the menu, or ask them to sign in with their approved Google account."}
        </p>
      )}
    </>
  );
}

export default function EmployeeTable({ employees, loading, error, filtered = false, currentUserRole, currentUserId, onEdit, onGenerateInvite, onToggleStatus, onRetry, onReset, onCreate, inviteBusy = false }) {
  const [expandedId, setExpandedId] = useState(null);
  if (loading) return <TableSkeleton label="Loading employees" />;
  if (error) return <ErrorState title="The directory could not load" message={error} onRetry={onRetry} />;
  if (!employees.length) {
    return filtered ? (
      <EmptyState title="No employees match these filters" action={<Button onClick={onReset}>Clear filters</Button>}>Try a different name, email or ID, or widen the role and status filters.</EmptyState>
    ) : (
      <EmptyState title="No employees yet" action={<Button variant="primary" onClick={onCreate}>Add the first employee</Button>}>Add people one at a time, or use People tools to import a CSV or sync Asana.</EmptyState>
    );
  }

  return (
    <table role="table" className="ui-table responsive-records md:table-fixed">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" className="w-[33%]">Employee</th>
          <th role="columnheader" className="hidden w-[20%] xl:table-cell">Department</th>
          <th role="columnheader" className="w-[11%]">Role</th>
          <th role="columnheader" className="w-[17%]">Sign-in</th>
          <th role="columnheader" className="w-[12%]">Asana</th>
          <th role="columnheader" className="w-[11%]">Status</th>
          <th role="columnheader" className="w-14"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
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
          const [accessLabel, accessTone, accessNote] = access(emp);
          const open = expandedId === id;
          return (
            <Fragment key={id}>
              <tr role="row" data-inactive={!active || undefined}>
                <td role="cell" className="record-main">
                  <div className="flex min-w-0 items-center gap-3">
                    <EmployeeAvatar name={emp.name} src={emp.picture} size="h-9 w-9" />
                    <div className="min-w-0">
                      <Link to={`/employees/${id}`} title={emp.name} className="cell-title block truncate hover:underline">{emp.name}</Link>
                      <p title={emp.email} className="truncate text-xs text-slate-500">{emp.email}</p>
                    </div>
                  </div>
                </td>
                <td role="cell" data-label="Department" className="hidden xl:table-cell">
                  <p className="truncate" title={emp.department || undefined}>{emp.department || <span className="text-slate-400">No department</span>}</p>
                  {emp.designation && <p className="truncate text-xs text-slate-500" title={emp.designation}>{emp.designation}</p>}
                </td>
                <td role="cell" data-label="Role"><Role role={emp.role} /></td>
                <td role="cell" data-label="Sign-in"><StatusBadge label={accessLabel} tone={accessTone} /><span className="block truncate pl-[15px] text-xs text-slate-500" title={accessNote}>{accessNote}</span></td>
                <td role="cell" data-label="Asana">{linked ? <span className="inline-flex items-center gap-1.5 text-slate-600"><Check aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" strokeWidth={2.5} />Linked</span> : <StatusBadge label="Not linked" tone="neutral" />}</td>
                <td role="cell" data-label="Status"><StatusBadge label={active ? "Active" : "Inactive"} tone={active ? "success" : "neutral"} /></td>
                <td role="cell" className="record-menu text-right">
                  <ActionMenu
                    label={"Actions for " + emp.name}
                    items={[
                      manageable && active && onGenerateInvite && { label: ready ? "Reset password" : "Invite employee", disabled: inviteBusy, onClick: () => onGenerateInvite(emp) },
                      editable && { label: "Edit employee", onClick: () => onEdit(emp) },
                      toggleable && { label: active ? "Deactivate" : "Activate", danger: active, onClick: () => onToggleStatus(emp) },
                      { label: open ? "Hide details" : "View details", onClick: () => setExpandedId(open ? null : id) },
                    ]}
                  />
                </td>
              </tr>
              {open && <tr role="row" id={`employee-details-${id}`} className="row-detail"><td role="cell" colSpan={7}><Details emp={emp} /></td></tr>}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
