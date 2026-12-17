import { useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Plus, ListChecks } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import useGoalLibrary from "../hooks/useGoalLibrary";
import GoalFilters from "../components/GoalFilters";
import GoalTable from "../components/GoalTable";
import GoalTemplateForm from "../components/GoalTemplateForm";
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
  const navigate = useNavigate();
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Goal Library
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {canManage
              ? "Create reusable goals for employees to choose from."
              : "Choose goals from this library to build your plan."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEmployee && (
            <button
              type="button"
              onClick={() => navigate("/goals/select")}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ListChecks className="h-4 w-4" />
              Select Goals
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Goal Template
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <p>{canManage
          ? "Start here: publish at least 3 monthly goals or 1 quarterly goal. Employees choose goals; you review their plans."
          : "Monthly: choose 3 goals. Quarterly: choose 1. Submit your plan, then update progress after approval."}</p>
        <button type="button" onClick={() => navigate(canManage ? "/goals/approvals" : "/goals/my")} className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-900">
          {canManage ? "Review employee plans" : "View my plans"}
        </button>
      </div>

      <GoalFilters
        filters={filters}
        onFilterChange={updateFilters}
        onReset={resetFilters}
        showStatusFilter={canManage}
      />

      <GoalTable
        goals={goals}
        loading={loading}
        error={error}
        canManage={canManage}
        onView={(tpl) => setViewingTemplate(tpl)}
        onEdit={handleOpenEdit}
        onDelete={setDeleteTarget}
        onToggleStatus={(tpl) => setStatusTarget(tpl)}
        onRetry={loadLibrary}
      />

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        limit={pagination.limit}
        onPageChange={changePage}
      />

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
              <h3 className="text-base font-bold text-slate-900">
                {viewingTemplate.title}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 capitalize">
                  {viewingTemplate.type}
                </span>
                {canManage && (
                  <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 capitalize">
                    {viewingTemplate.status || "active"}
                  </span>
                )}
                {viewingTemplate.category && (
                  <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {viewingTemplate.category}
                  </span>
                )}
              </div>
            </div>

            {viewingTemplate.description && (
              <p className="text-slate-600 leading-relaxed">
                {viewingTemplate.description}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-xs text-slate-500 block">KPI</span>
                <span className="font-semibold text-slate-900">
                  {viewingTemplate.kpi}
                </span>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-xs text-slate-500 block">Target</span>
                <span className="font-semibold text-slate-900">
                  {viewingTemplate.target}
                </span>
              </div>
            </div>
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
