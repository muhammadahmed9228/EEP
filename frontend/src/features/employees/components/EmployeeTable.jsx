import { Link } from "react-router-dom";
import { Eye, KeyRound, Pencil, UserCheck, UserX } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import Loader from "../../../shared/components/Loader";

const EmployeeTable = ({
  employees,
  loading,
  error,
  currentUserRole,
  currentUserId,
  onEdit,
  onGenerateInvite,
  onToggleStatus,
  onRetry,
}) => {
  const canEditEmployee = (targetEmployee) => {
    if (targetEmployee.role === ROLES.SUPERADMIN) {
      return (
        Boolean(currentUserId) &&
        String(targetEmployee.id || targetEmployee._id) ===
          String(currentUserId)
      );
    }
    if (currentUserRole === ROLES.SUPERADMIN) return true;
    if (currentUserRole === ROLES.ADMIN) {
      return targetEmployee.role === ROLES.EMPLOYEE;
    }
    return false;
  };

  const canToggleEmployeeStatus = (targetEmployee) => {
    if (targetEmployee.role === ROLES.SUPERADMIN) return false;
    if (currentUserRole === ROLES.SUPERADMIN) return true;
    if (currentUserRole === ROLES.ADMIN) {
      return targetEmployee.role === ROLES.EMPLOYEE;
    }
    return false;
  };

  const canInviteEmployee = (targetEmployee) => {
    if (targetEmployee.role === ROLES.SUPERADMIN) {
      return currentUserRole === ROLES.SUPERADMIN;
    }
    if (currentUserRole === ROLES.SUPERADMIN) return true;
    if (currentUserRole === ROLES.ADMIN) {
      return targetEmployee.role === ROLES.EMPLOYEE;
    }
    return false;
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <Loader label="Loading employees..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
        <p className="text-sm text-red-600 font-medium">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  if (!employees.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-900">
          No employees found
        </p>
        <p className="text-xs text-slate-500">
          Try adjusting your search or filter criteria, or add a new employee.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3.5">Name</th>
              <th className="px-4 py-3.5">Email</th>
              <th className="px-4 py-3.5">Asana Sync</th>
              <th className="px-4 py-3.5">Asana Role</th>
              <th className="px-4 py-3.5">Last Synced</th>
              <th className="px-4 py-3.5">Portal Role</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {employees.map((emp) => {
              const empId = emp.id || emp._id;
              const editable = canEditEmployee(emp);
              const invitable = canInviteEmployee(emp);
              const toggleable = canToggleEmployeeStatus(emp);
              const isActive = emp.status === "active";
              const isAsanaLinked = Boolean(emp.asanaUserGid);
              const asanaRoleLabel =
                emp.asanaAccountType === "admin"
                  ? "Workspace Admin"
                  : emp.asanaAccountType === "guest"
                    ? "Guest"
                    : emp.asanaAccountType === "member"
                      ? "Member"
                      : isAsanaLinked
                        ? "Member"
                        : "—";

              return (
                <tr key={empId} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      {emp.picture ? (
                        <img
                          src={emp.picture}
                          alt={emp.name}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 rounded-full object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                          {emp.name?.charAt(0)?.toUpperCase() || "E"}
                        </div>
                      )}
                      <div>
                        <span className="block">{emp.name}</span>
                        {(emp.designation || emp.department) && (
                          <span className="block text-[11px] font-normal text-slate-500">
                            {[emp.designation, emp.department]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {emp.email}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {isAsanaLinked ? (
                      <div>
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium">
                          Linked
                        </span>
                        <span className="block text-[11px] text-slate-400 font-mono mt-0.5">
                          {emp.asanaUserGid}
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-[11px] font-medium">
                        Not Linked
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {asanaRoleLabel !== "—" ? (
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                          emp.asanaAccountType === "admin"
                            ? "bg-indigo-50 text-indigo-700"
                            : emp.asanaAccountType === "guest"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {asanaRoleLabel}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap text-xs">
                    {emp.asanaLastSyncedAt
                      ? new Date(emp.asanaLastSyncedAt).toLocaleDateString(
                          undefined,
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          }
                        )
                      : "—"}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {emp.role}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {emp.status}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Link
                        to={`/employees/${empId}`}
                        title="View Profile"
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>

                      {invitable && isActive && onGenerateInvite && (
                        <button
                          type="button"
                          onClick={() => onGenerateInvite(emp)}
                          title="Generate Invite / Reset Password Link"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                      )}

                      {editable && (
                        <button
                          type="button"
                          onClick={() => onEdit(emp)}
                          title="Edit Employee"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}

                      {toggleable && (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(emp)}
                          title={isActive ? "Deactivate" : "Activate"}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isActive
                              ? "text-red-600 hover:bg-red-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          {isActive ? (
                            <UserX className="h-4 w-4" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default EmployeeTable;