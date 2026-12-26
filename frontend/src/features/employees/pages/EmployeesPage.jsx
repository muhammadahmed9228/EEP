import ActionMenu from "../../../shared/components/ActionMenu";
import DataFreshness from "../../../shared/components/DataFreshness";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { UserPlus } from "lucide-react";
import useEmployees from "../hooks/useEmployees";
import EmployeeFilters from "../components/EmployeeFilters";
import EmployeeTable from "../components/EmployeeTable";
import EmployeeForm from "../components/EmployeeForm";
import CSVImportModal from "../components/CSVImportModal";
import AsanaSyncPanel from "../components/AsanaSyncPanel";
import AuditHistoryTable from "../components/AuditHistoryTable";
import AttendanceAccess from "../components/AttendanceAccess";
import InviteLinkModal from "../components/InviteLinkModal";
import { generateEmployeeInviteLink } from "../services/employeeService";
import Modal from "../../../shared/components/Modal";
import { Button, PageHeader, Tabs } from "../../../shared/components/DesignSystem";
import Disclosure from "../../../shared/components/Disclosure";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import Pagination from "../../../shared/components/Pagination";
import {
  createEmployeeThunk,
  updateEmployeeThunk,
  updateEmployeeStatusThunk,
  getAuditLogsThunk,
  clearEmployeeErrors,
} from "../employeeSlice";

const setupSteps = [
  ["Add them", "Add one employee, import a CSV, or sync the company Asana workspace."],
  ["Give them a way in", "Check their email, department and ID. Use the row menu to generate a private password setup link, or let them use their approved Google account."],
  ["Confirm access", "Check the Sign-in column. Asana linking is separate from portal access."],
  ["When someone leaves", "Deactivate their account to end their sessions and cancel outstanding invites. Their history stays available."],
];

const EmployeesPage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { actionLoading, actionError } = useSelector((state) => state.employees);

  const {
    employees,
    directoryCache,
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
  const [inviteTarget, setInviteTarget] = useState(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  const handleGenerateInvite = async (employee) => {
    if (inviteBusy) return;
    setInviteBusy(true);
    const id = employee.id || employee._id;
    try {
      const res = await generateEmployeeInviteLink(id);
      setInviteData(res.data);
      setInviteTarget(null);
      refreshData();
    } catch (err) {
      toast.error(err?.message || "Failed to generate invite link.");
    } finally {
      setInviteBusy(false);
    }
  };

  const refreshData = () => {
    loadEmployees({ force: true });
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
        setInviteTarget(result.payload);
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
      if (result.payload?.attendanceSync && result.payload.attendanceSync.state !== "completed") toast.warning("Attendance access deactivation is pending. Open Attendance Access history to review and retry.", { autoClose: false });
      setStatusTarget(null);
      refreshData();
    } else {
      toast.error(result.payload || "Failed to update employee status.");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="People"
        description="Add people, set up access and keep employee records up to date."
        actions={
          <>
            <ActionMenu label="People tools" className="!border-slate-300 !bg-white" items={[{label:"Refresh directory",disabled:loading,onClick:refreshData},{label:"Import CSV",onClick:()=>setCsvModalOpen(true)},{label:"Sync Asana",onClick:()=>setAsanaModalOpen(true)}]}/>
            <Button variant="primary" onClick={handleOpenCreate}>
              <UserPlus className="h-4 w-4" />
              Add Employee
            </Button>
          </>
        }
      >
        <Tabs
          label="People sections"
          value={activeTab}
          onChange={setActiveTab}
          items={[["directory", "Directory"], ["attendance-access", "Attendance Access"], ["audit", "Audit History"]]}
        />
      </PageHeader>

      {activeTab === "directory" ? (
        <div className="space-y-4">
          <div className="ui-panel">
            <EmployeeFilters filters={filters} onFilterChange={updateFilters} onReset={resetFilters}>
              {!loading && !error && pagination.total > 0 && <p className="text-sm font-semibold text-slate-900 tabular-nums">{pagination.total} {pagination.total === 1 ? "person" : "people"}</p>}
              {directoryCache && <DataFreshness data={{ clientCache: directoryCache }} loading={loading} error={error} />}
            </EmployeeFilters>

            <EmployeeTable
              employees={employees}
              loading={loading}
              error={error}
              filtered={Boolean(filters.search || filters.role || filters.status)}
              currentUserRole={user?.role}
              currentUserId={user?.id || user?._id}
              onEdit={handleOpenEdit}
              onGenerateInvite={setInviteTarget}
              inviteBusy={inviteBusy}
              onToggleStatus={(emp) => setStatusTarget(emp)}
              onRetry={loadEmployees}
              onReset={resetFilters}
              onCreate={handleOpenCreate}
            />

            {!loading && !error && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPageChange={changePage}
              />
            )}
          </div>

          <Disclosure title="How to set someone up" className="rounded-[10px] border border-slate-300 bg-slate-100 px-[18px]">
            <ol className="grid gap-x-8 gap-y-4 border-t border-slate-300 pt-4 pb-5 text-sm sm:grid-cols-2 xl:grid-cols-4">
              {setupSteps.map(([title, text], index) => (
                <li key={title} className="flex gap-3">
                  <span aria-hidden="true" className="text-lg leading-6 font-semibold text-slate-500 tabular-nums">{index + 1}</span>
                  <div><p className="font-semibold text-slate-900">{title}</p><p className="mt-0.5 text-slate-600">{text}</p></div>
                </li>
              ))}
            </ol>
          </Disclosure>
        </div>
      ) : activeTab === "attendance-access" ? (
        <AttendanceAccess />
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
        message={statusTarget?.status === "active" ? `Deactivate ${statusTarget?.name}? Sign-in will be blocked, sessions revoked and outstanding invites cancelled. Employee records and history are preserved.` : `Activate ${statusTarget?.name}? This restores sign-in access. Generate a new invite if they need a password.`}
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
      <ConfirmDialog
        isOpen={Boolean(inviteTarget)}
        onClose={() => !inviteBusy && setInviteTarget(null)}
        onConfirm={() => inviteTarget && handleGenerateInvite(inviteTarget)}
        title="Generate password setup link"
        message={`Generate a one-time link for ${inviteTarget?.name} (${inviteTarget?.email})? It lasts 7 days and replaces any previous invite. Copy and share it privately; this does not send an email.`}
        confirmLabel="Generate link"
        variant="primary"
        loading={inviteBusy}
      />
      <InviteLinkModal
        isOpen={Boolean(inviteData)}
        onClose={() => setInviteData(null)}
        inviteData={inviteData}
      />
    </div>
  );
};

export default EmployeesPage;
