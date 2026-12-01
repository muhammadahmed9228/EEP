import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { UserPlus, Upload, RefreshCw } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import useEmployees from "../hooks/useEmployees";
import EmployeeFilters from "../components/EmployeeFilters";
import EmployeeTable from "../components/EmployeeTable";
import EmployeeForm from "../components/EmployeeForm";
import CSVImportModal from "../components/CSVImportModal";
import AsanaSyncPanel from "../components/AsanaSyncPanel";
import AuditHistoryTable from "../components/AuditHistoryTable";
import InviteLinkModal from "../components/InviteLinkModal";
import { generateEmployeeInviteLink } from "../services/employeeService";
import Modal from "../../../shared/components/Modal";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import Pagination from "../../../shared/components/Pagination";
import {
  createEmployeeThunk,
  updateEmployeeThunk,
  updateEmployeeStatusThunk,
  getAuditLogsThunk,
  clearEmployeeErrors,
} from "../employeeSlice";

const EmployeesPage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { actionLoading, actionError } = useSelector((state) => state.employees);

  const {
    employees,
    pagination,
    filters,
    loading,
    error,
    loadEmployees,
    updateFilters,
    changePage,
    resetFilters,
  } = useEmployees();

  const [activeTab, setActiveTab] = useState("directory");
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [asanaModalOpen, setAsanaModalOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState(null);
  const [inviteData, setInviteData] = useState(null);

  const handleGenerateInvite = async (employee) => {
    const id = employee.id || employee._id;
    try {
      const res = await generateEmployeeInviteLink(id);
      setInviteData(res.data);
    } catch (err) {
      toast.error(err?.message || "Failed to generate invite link.");
    }
  };

  const refreshData = () => {
    loadEmployees();
    dispatch(getAuditLogsThunk());
  };

  const handleOpenCreate = () => {
    dispatch(clearEmployeeErrors());
    setEditingEmployee(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (employee) => {
    dispatch(clearEmployeeErrors());
    setEditingEmployee(employee);
    setFormModalOpen(true);
  };

  const handleCloseForm = () => {
    if (actionLoading) return;
    setFormModalOpen(false);
    setEditingEmployee(null);
    dispatch(clearEmployeeErrors());
  };

  const handleFormSubmit = async (payload) => {
    if (editingEmployee) {
      const id = editingEmployee.id || editingEmployee._id;
      const result = await dispatch(updateEmployeeThunk({ id, payload }));
      if (updateEmployeeThunk.fulfilled.match(result)) {
        toast.success("Employee profile updated.");
        setFormModalOpen(false);
        setEditingEmployee(null);
        refreshData();
      } else {
        toast.error(result.payload || "Failed to update employee.");
      }
    } else {
      const result = await dispatch(createEmployeeThunk(payload));
      if (createEmployeeThunk.fulfilled.match(result)) {
        toast.success("Employee created successfully.");
        setFormModalOpen(false);
        refreshData();
      } else {
        toast.error(result.payload || "Failed to create employee.");
      }
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    const id = statusTarget.id || statusTarget._id;
    const nextStatus =
      statusTarget.status === "active" ? "inactive" : "active";

    const result = await dispatch(
      updateEmployeeStatusThunk({ id, status: nextStatus })
    );

    if (updateEmployeeStatusThunk.fulfilled.match(result)) {
      toast.success(
        `Employee ${nextStatus === "active" ? "activated" : "deactivated"}.`
      );
      setStatusTarget(null);
      refreshData();
    } else {
      toast.error(result.payload || "Failed to update employee status.");
    }
  };

  const nextStatusLabel =
    statusTarget?.status === "active" ? "deactivate" : "activate";

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Employees
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage team directory, CSV imports, Asana sync, and audit logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={() => setAsanaModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Asana Sync
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Add Employee
          </button>
        </div>
      </div>

      {/* View Switcher: Directory vs Audit History */}
      <div className="border-b border-slate-200 flex items-center gap-6">
        <button
          type="button"
          onClick={() => setActiveTab("directory")}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === "directory"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Directory
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("audit")}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === "audit"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Audit History
        </button>
      </div>

      {activeTab === "directory" ? (
        <div className="space-y-4">
          <EmployeeFilters
            filters={filters}
            onFilterChange={updateFilters}
            onReset={resetFilters}
          />

          <EmployeeTable
            employees={employees}
            loading={loading}
            error={error}
            currentUserRole={user?.role}
            currentUserId={user?.id || user?._id}
            onEdit={handleOpenEdit}
            onGenerateInvite={handleGenerateInvite}
            onToggleStatus={(emp) => setStatusTarget(emp)}
            onRetry={loadEmployees}
          />

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            onPageChange={changePage}
          />
        </div>
      ) : (
        <AuditHistoryTable />
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={handleCloseForm}
        title={editingEmployee ? "Edit Employee" : "Create Employee"}
        size="lg"
      >
        <EmployeeForm
          initialData={editingEmployee}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseForm}
          loading={actionLoading}
          apiError={actionError}
        />
      </Modal>

      {/* Activate / Deactivate Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => !actionLoading && setStatusTarget(null)}
        onConfirm={handleConfirmStatusChange}
        title={`${statusTarget?.status === "active" ? "Deactivate" : "Activate"} Employee`}
        message={`Are you sure you want to ${nextStatusLabel} ${statusTarget?.name || "this employee"}?`}
        confirmLabel={
          statusTarget?.status === "active" ? "Deactivate" : "Activate"
        }
        variant={statusTarget?.status === "active" ? "danger" : "primary"}
        loading={actionLoading}
      />

      {/* CSV Import Modal */}
      <CSVImportModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        onImportSuccess={refreshData}
      />

      {/* Asana Sync Modal */}
      <AsanaSyncPanel
        isOpen={asanaModalOpen}
        onClose={() => setAsanaModalOpen(false)}
        onSyncSuccess={refreshData}
      />

      {/* Invite / Reset Password Modal */}
      <InviteLinkModal
        isOpen={Boolean(inviteData)}
        onClose={() => setInviteData(null)}
        inviteData={inviteData}
      />
    </div>
  );
};

export default EmployeesPage;