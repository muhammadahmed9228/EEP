import {
  BadgeCheck,
  Briefcase,
  Building2,
  Clock,
  Hash,
  KeyRound,
  Link2,
  Mail,
  Pencil,
  RefreshCw,
  Shield,
  UserCheck,
  UserCog,
  UserX,
} from "lucide-react";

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
    if (!value) return "—";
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
      ? "Workspace Admin"
      : employee.asanaAccountType === "guest"
        ? "Guest"
        : employee.asanaAccountType === "member"
          ? "Member"
          : isAsanaLinked
            ? "Member"
            : "—";

  const fields = [
    {
      label: "Portal Role",
      value: employee.role,
      icon: Shield,
    },
    {
      label: "Asana Status",
      value: isAsanaLinked ? "Linked" : "Not Linked",
      icon: Link2,
      highlight: isAsanaLinked,
    },
    {
      label: "Asana User GID",
      value: employee.asanaUserGid || "—",
      icon: Hash,
    },
    {
      label: "Asana Role",
      value: asanaRoleLabel,
      icon: UserCog,
    },
    {
      label: "Last Asana Sync",
      value: formatDateTime(employee.asanaLastSyncedAt),
      icon: RefreshCw,
    },
    {
      label: "Work Schedule",
      value: employee.workSchedule || "—",
      icon: Clock,
    },
    ...(employee.department
      ? [
          {
            label: "Department",
            value: employee.department,
            icon: Building2,
          },
        ]
      : []),
    ...(employee.designation
      ? [
          {
            label: "Designation",
            value: employee.designation,
            icon: Briefcase,
          },
        ]
      : []),
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {employee.picture ? (
            <img
              src={employee.picture}
              alt={employee.name}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-slate-900 text-white flex items-center justify-center text-xl font-bold shrink-0">
              {employee.name?.charAt(0)?.toUpperCase() || "E"}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">
                {employee.name}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                <BadgeCheck className="h-3.5 w-3.5" />
                {employee.status}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              {employee.email}
            </p>
          </div>
        </div>

        {(canEdit || canToggleStatus || canInvite) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {canInvite && isActive && (
              <button
                type="button"
                onClick={onGenerateInvite}
                disabled={inviteLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                {inviteLoading ? "Generating..." : "Invite / Reset Password"}
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
                Edit Profile
              </button>
            )}

            {canToggleStatus && (
              <button
                type="button"
                onClick={onToggleStatus}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  isActive
                    ? "text-red-600 bg-red-50 hover:bg-red-100 border border-red-200"
                    : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200"
                }`}
              >
                {isActive ? (
                  <>
                    <UserX className="h-4 w-4" />
                    Deactivate
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" />
                    Activate
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      <dl className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {fields.map(({ label, value, icon: Icon, highlight }) => (
          <div
            key={label}
            className="rounded-lg bg-slate-50 p-4 border border-slate-100"
          >
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Icon className="h-3.5 w-3.5" />
              {label}
            </dt>
            <dd
              className={`mt-1.5 text-sm font-semibold ${
                highlight ? "text-emerald-700" : "text-slate-900"
              }`}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export default EmployeeDetails;
