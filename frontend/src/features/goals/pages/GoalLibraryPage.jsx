import { useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Plus } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import useGoalLibrary from "../hooks/useGoalLibrary";
import GoalFilters from "../components/GoalFilters";
import GoalTable from "../components/GoalTable";
import GoalTemplateForm from "../components/GoalTemplateForm";
import { Button, PageHeader } from "../../../shared/components/DesignSystem";
import Modal from "../../../shared/components/Modal";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import Pagination from "../../../shared/components/Pagination";
import {
  createGoalTemplateThunk,
  updateGoalTemplateThunk,
  updateGoalTemplateStatusThunk,
  deleteGoalTemplateThunk,
  clearGoalErrors,
} from "../goalSlice";

const GoalLibraryPage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { actionError } = useSelector((state) => state.goals);

  const canManage =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;
  const isEmployee = user?.role === ROLES.EMPLOYEE;

  const fixedFilters = useMemo(
    () => (isEmployee ? { status: "active" } : {}),
    [isEmployee]
  );

  const {
    goals,
    pagination,
    filters,
    loading,
    actionLoading,
    error,
    loadLibrary,
    updateFilters,
    changePage,
    resetFilters,
  } = useGoalLibrary({ fixedFilters });

  const [formOpen, setFormOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [viewingTemplate, setViewingTemplate] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleDelete = async () => {
    if (!deleteTarget || actionLoading) return;
    const result = await dispatch(deleteGoalTemplateThunk(deleteTarget.id || deleteTarget._id));
    if (deleteGoalTemplateThunk.fulfilled.match(result)) {
      toast.success("Goal template deleted.");
      setDeleteTarget(null);
      loadLibrary();
    } else {
      toast.error(result.payload || "Failed to delete template.");
    }
  };

  const handleOpenCreate = () => {
    dispatch(clearGoalErrors());
    setEditingTemplate(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (template) => {
    if (template.status === "archived") {
      toast.info("Reactivate this template before editing.");
      return;
    }
    dispatch(clearGoalErrors());
    setEditingTemplate(template);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    if (actionLoading) return;
    setFormOpen(false);
    setEditingTemplate(null);
    dispatch(clearGoalErrors());
  };

  const handleFormSubmit = async (payload) => {
    if (editingTemplate) {
      const id = editingTemplate.id || editingTemplate._id;
      const result = await dispatch(
        updateGoalTemplateThunk({ id, payload })
      );
      if (updateGoalTemplateThunk.fulfilled.match(result)) {
        toast.success("Goal template updated.");
        setFormOpen(false);
        setEditingTemplate(null);
        loadLibrary();
      } else {
        toast.error(result.payload || "Failed to update template.");
      }
    } else {
      const result = await dispatch(createGoalTemplateThunk(payload));
      if (createGoalTemplateThunk.fulfilled.match(result)) {
        toast.success("Goal template created.");
        setFormOpen(false);
        loadLibrary();
      } else {
        toast.error(result.payload || "Failed to create template.");
      }
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    const id = statusTarget.id || statusTarget._id;
    const nextStatus =
      statusTarget.status === "archived" ? "active" : "archived";

    const result = await dispatch(
      updateGoalTemplateStatusThunk({ id, status: nextStatus })
    );

    if (updateGoalTemplateStatusThunk.fulfilled.match(result)) {
      toast.success(
        `Template ${nextStatus === "archived" ? "archived" : "reactivated"}.`
      );
      setStatusTarget(null);
      loadLibrary();
    } else {
      toast.error(result.payload || "Failed to update template status.");
    }
  };

  const isArchiving = statusTarget?.status !== "archived";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Goal Library"
        description={
          canManage
            ? "Goals employees can choose from. A monthly plan uses 3 goals whose weights add up to 100%. A quarterly plan uses 1 goal at 100%."
            : "Goals you can build a plan from. A monthly plan uses 3 goals whose weights add up to 100%. A quarterly plan uses 1 goal at 100%."
        }
        actions={
          <>
            <Link className="ui-button" to={canManage ? "/goals/approvals" : "/goals/my"}>{canManage ? "Review employee plans" : "View my plans"}</Link>
            {isEmployee && <Link className="ui-button ui-button-primary" to="/goals/select">Select Goals</Link>}
            {canManage && <Button variant="primary" onClick={handleOpenCreate}><Plus className="h-4 w-4" />New Goal Template</Button>}
          </>
        }
      />

      <div className="ui-panel">
        <GoalFilters filters={filters} onFilterChange={updateFilters} onReset={resetFilters} showStatusFilter={canManage} />
        <GoalTable
          goals={goals}
          loading={loading}
          error={error}
          canManage={canManage}
          filtered={Boolean(filters.search || filters.type || (canManage && filters.status))}
          onView={setViewingTemplate}
          onEdit={handleOpenEdit}
          onDelete={setDeleteTarget}
          onToggleStatus={setStatusTarget}
          onRetry={loadLibrary}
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

      {/* Create / Edit Template Modal */}
      <Modal
        isOpen={formOpen}
        onClose={handleCloseForm}
        title={editingTemplate ? "Edit Goal Template" : "Create Goal Template"}
        size="lg"
      >
        <GoalTemplateForm
          initialData={editingTemplate}
          onSubmit={handleFormSubmit}
          onCancel={handleCloseForm}
          loading={actionLoading}
          apiError={actionError}
        />
      </Modal>

      {/* Template Details Modal */}
      <Modal
        isOpen={Boolean(viewingTemplate)}
        onClose={() => setViewingTemplate(null)}
        title="Goal Template Details"
        size="md"
      >
        {viewingTemplate && (
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="text-base font-semibold">{viewingTemplate.title}</h3>
              {viewingTemplate.description && <p className="mt-1 whitespace-pre-wrap text-slate-600">{viewingTemplate.description}</p>}
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-200 pt-4">
              {[
                ["Measured by", viewingTemplate.kpi],
                ["Target", viewingTemplate.target],
                ["Plan type", viewingTemplate.type === "quarterly" ? "Quarterly" : "Monthly"],
                ["Category", viewingTemplate.category || "Uncategorised"],
                canManage && ["Status", viewingTemplate.status === "archived" ? "Archived" : "Active"],
              ].filter(Boolean).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Modal>

      {/* Archive / Reactivate Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !actionLoading && setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Goal Template"
        message={`Permanently delete "${deleteTarget?.title}" from the library? Existing employee goal plans and scores will be preserved. This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={actionLoading}
      />

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => !actionLoading && setStatusTarget(null)}
        onConfirm={handleConfirmStatusChange}
        title={isArchiving ? "Archive Goal Template" : "Reactivate Goal Template"}
        message={
          isArchiving
            ? `Archive "${statusTarget?.title}"? Employees will no longer be able to select it, and it cannot be edited while archived.`
            : `Reactivate "${statusTarget?.title}" so it becomes available again?`
        }
        confirmLabel={isArchiving ? "Archive" : "Reactivate"}
        variant={isArchiving ? "danger" : "primary"}
        loading={actionLoading}
      />
    </div>
  );
};

export default GoalLibraryPage;
