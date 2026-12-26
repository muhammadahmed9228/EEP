import EmployeeAvatar from "../../../shared/components/EmployeeAvatar";
import ActionMenu from "../../../shared/components/ActionMenu";
import { Button, StatusBadge, Tag } from "../../../shared/components/DesignSystem";
import { ROLES } from "../../../shared/constants/roles";

const roleNames = { [ROLES.SUPERADMIN]: "CEO", [ROLES.ADMIN]: "HR" };

function Facts({ title, items }) {
  return (
    <div className="min-w-0 px-[18px] py-5 sm:px-6">
      <h3 className="ui-section-title">{title}</h3>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="mt-0.5 font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const EmployeeDetails = ({
  employee,
  canEdit = false,
  canToggleStatus = false,
  canInvite = false,
  inviteLoading = false,
  onEdit,
  onToggleStatus,
  onGenerateInvite,
}) => {
  if (!employee) return null;

  const isActive = employee.status === "active";
  const isAsanaLinked = Boolean(employee.asanaUserGid);

  const formatDateTime = (value) => {
    if (!value) return "Not recorded";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const asanaRoleLabel =
    employee.asanaAccountType === "admin"
      ? "Workspace admin"
      : employee.asanaAccountType === "guest"
        ? "Guest"
        : employee.asanaAccountType === "member"
          ? "Member"
          : isAsanaLinked
            ? "Member"
            : "Not linked";

  const work = [
    ["Department", employee.department || "Not set"],
    ["Job title", employee.designation || "Not set"],
    ["Employee ID", employee.employeeId || "Not set"],
    ["Work schedule", employee.workSchedule || "Not set"],
    ["Joined", formatDateTime(employee.joiningDate)],
  ];
  const asana = [
    ["Connection", <StatusBadge key="asana" label={isAsanaLinked ? "Linked" : "Not linked"} tone={isAsanaLinked ? "success" : "neutral"} />],
    ["Workspace role", asanaRoleLabel],
    ["Last sync", formatDateTime(employee.asanaLastSyncedAt)],
    ["User ID", employee.asanaUserGid || "Not linked"],
  ];

  return (
    <section className="ui-panel">
      <div className="ui-ink !rounded-b-none flex flex-wrap items-center justify-between gap-4 px-[18px] py-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <EmployeeAvatar name={employee.name} src={employee.picture} size="h-14 w-14" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-xl font-semibold tracking-tight">{employee.name}</h2>
              <Tag tone={roleNames[employee.role] ? "brand" : undefined}>{roleNames[employee.role] || "Employee"}</Tag>
              <StatusBadge label={isActive ? "Active" : "Inactive"} tone={isActive ? "success" : "neutral"} />
            </div>
            <p className="ink-muted mt-0.5 text-sm break-all">{employee.email}</p>
          </div>
        </div>
        {(canEdit || canToggleStatus || canInvite) && (
          <div className="flex items-center gap-2">
            {canEdit && <Button className="text-slate-900" onClick={onEdit}>Edit profile</Button>}
            {((canInvite && isActive) || canToggleStatus) && (
              <ActionMenu
                label="Employee access actions"
                className="!border-white/25 !text-white hover:!bg-white/10"
                items={[
                  canInvite && isActive && { label: inviteLoading ? "Creating link" : "Invite or reset password", disabled: inviteLoading, onClick: onGenerateInvite },
                  canToggleStatus && { label: isActive ? "Deactivate" : "Activate", danger: isActive, onClick: onToggleStatus },
                ]}
              />
            )}
          </div>
        )}
      </div>
      <div className="grid divide-y divide-slate-200 lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-y-0">
        <Facts title="Work" items={work} />
        <Facts title="Asana" items={asana} />
      </div>
    </section>
  );
};

export default EmployeeDetails;
