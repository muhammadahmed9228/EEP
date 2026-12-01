import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { Calendar, Plus, RefreshCw, AlertCircle } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import { fetchEmployees } from "../../employees/services/employeeService";
import {
  createAttendanceThunk,
  updateAttendanceThunk,
  submitCorrectionThunk,
  decideCorrectionThunk,
  clearAttendanceActionError,
} from "../attendanceSlice";
import useAttendance from "../hooks/useAttendance";
import AttendanceSummaryCards from "../components/AttendanceSummaryCards";
import AttendanceTable from "../components/AttendanceTable";
import AttendanceFormModal from "../components/AttendanceFormModal";
import CorrectionRequestModal from "../components/CorrectionRequestModal";
import CorrectionList from "../components/CorrectionList";
import CorrectionDecisionDialog from "../components/CorrectionDecisionDialog";
import Loader from "../../../shared/components/Loader";

const AttendancePage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const isAdminOrSuperadmin =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;
  const isEmployee = user?.role === ROLES.EMPLOYEE;

  const {
    month,
    selectedEmployeeId,
    records,
    summary,
    corrections,
    correctionFilters,
    correctionPagination,
    loading,
    correctionsLoading,
    actionLoading,
    error,
    correctionsError,
    actionError,
    loadAttendance,
    loadCorrections,
    changeMonth,
    changeEmployee,
    changeCorrectionStatus,
    changeCorrectionPage,
  } = useAttendance();

  const [employeesList, setEmployeesList] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  // HR/CEO Create & Edit Attendance Modal State
  const [formModalState, setFormModalState] = useState({
    isOpen: false,
    mode: "create", // "create" | "edit"
    record: null,
  });

  // Employee Correction Request Modal State
  const [correctionModalRecord, setCorrectionModalRecord] = useState(null);

  // HR/CEO Correction Decision Dialog State
  const [decisionState, setDecisionState] = useState({
    isOpen: false,
    correction: null,
    decision: "approved", // "approved" | "rejected"
  });

  useEffect(() => {
    if (!isAdminOrSuperadmin) return;

    let active = true;
    const loadDirectory = async () => {
      setEmployeesLoading(true);
      try {
        const res = await fetchEmployees({ page: 1, limit: 100 });
        if (active) {
          setEmployeesList(res.data?.employees ?? []);
        }
      } catch {
        if (active) {
          setEmployeesList([]);
        }
      } finally {
        if (active) {
          setEmployeesLoading(false);
        }
      }
    };

    loadDirectory();
    return () => {
      active = false;
    };
  }, [isAdminOrSuperadmin]);

  useEffect(() => {
    if (!isAdminOrSuperadmin && selectedEmployeeId !== "me") {
      changeEmployee("me");
    }
  }, [isAdminOrSuperadmin, selectedEmployeeId, changeEmployee]);

  const handleRefreshAll = () => {
    loadAttendance({ employeeId: selectedEmployeeId, month });
    loadCorrections();
  };

  const openCreateModal = () => {
    dispatch(clearAttendanceActionError());
    setFormModalState({
      isOpen: true,
      mode: "create",
      record: null,
    });
  };

  const openEditModal = (record) => {
    dispatch(clearAttendanceActionError());
    setFormModalState({
      isOpen: true,
      mode: "edit",
      record,
    });
  };

  const closeFormModal = () => {
    dispatch(clearAttendanceActionError());
    setFormModalState({
      isOpen: false,
      mode: "create",
      record: null,
    });
  };

  const handleAttendanceFormSubmit = async (payload) => {
    if (formModalState.mode === "edit" && formModalState.record) {
      const recordId = formModalState.record.id || formModalState.record._id;
      const result = await dispatch(
        updateAttendanceThunk({ id: recordId, payload })
      );
      if (updateAttendanceThunk.fulfilled.match(result)) {
        toast.success("Attendance record updated.");
        closeFormModal();
        loadAttendance({ employeeId: selectedEmployeeId, month });
      } else {
        toast.error(result.payload || "Failed to update attendance record.");
      }
    } else {
      const result = await dispatch(createAttendanceThunk(payload));
      if (createAttendanceThunk.fulfilled.match(result)) {
        toast.success("Attendance record created.");
        closeFormModal();
        if (payload.employeeId && payload.employeeId !== selectedEmployeeId) {
          changeEmployee(payload.employeeId);
        } else {
          loadAttendance({ employeeId: selectedEmployeeId, month });
        }
      } else {
        toast.error(result.payload || "Failed to create attendance record.");
      }
    }
  };

  const openCorrectionModal = (record) => {
    dispatch(clearAttendanceActionError());
    setCorrectionModalRecord(record);
  };

  const closeCorrectionModal = () => {
    dispatch(clearAttendanceActionError());
    setCorrectionModalRecord(null);
  };

  const handleCorrectionSubmit = async (payload) => {
    if (!correctionModalRecord) return;
    const attendanceId =
      correctionModalRecord.id || correctionModalRecord._id;
    const result = await dispatch(
      submitCorrectionThunk({ attendanceId, payload })
    );
    if (submitCorrectionThunk.fulfilled.match(result)) {
      toast.success("Correction request submitted.");
      closeCorrectionModal();
      loadCorrections({ page: 1 });
    } else {
      toast.error(result.payload || "Failed to submit correction request.");
    }
  };

  const openDecisionDialog = (correction, decision) => {
    dispatch(clearAttendanceActionError());
    setDecisionState({
      isOpen: true,
      correction,
      decision,
    });
  };

  const closeDecisionDialog = () => {
    dispatch(clearAttendanceActionError());
    setDecisionState({
      isOpen: false,
      correction: null,
      decision: "approved",
    });
  };

  const handleConfirmDecision = async (payload) => {
    if (!decisionState.correction) return;
    const correctionId =
      decisionState.correction.id || decisionState.correction._id;
    const result = await dispatch(
      decideCorrectionThunk({ id: correctionId, payload })
    );
    if (decideCorrectionThunk.fulfilled.match(result)) {
      toast.success(
        payload.decision === "approved"
          ? "Correction approved and attendance updated."
          : "Correction request rejected."
      );
      closeDecisionDialog();
      loadCorrections();
      loadAttendance({ employeeId: selectedEmployeeId, month });
    } else {
      toast.error(result.payload || "Failed to process decision.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance & Corrections
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdminOrSuperadmin
              ? "View monthly employee attendance, create or update records, and review time corrections."
              : "View your monthly attendance summary, check-in/out logs, and correction requests."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {isAdminOrSuperadmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Record</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={loading || correctionsLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-end gap-4">
        <div>
          <label
            htmlFor="attendance-month-select"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Reporting Month
          </label>
          <div className="relative">
            <Calendar className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
            <input
              id="attendance-month-select"
              type="month"
              value={month}
              onChange={(e) => changeMonth(e.target.value)}
              className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        {isAdminOrSuperadmin && (
          <div className="min-w-[240px] flex-1 max-w-sm">
            <label
              htmlFor="attendance-employee-select"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Employee
            </label>
            <select
              id="attendance-employee-select"
              value={selectedEmployeeId}
              onChange={(e) => changeEmployee(e.target.value)}
              disabled={employeesLoading}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="me">My Attendance ({user?.name || "Me"})</option>
              {employeesList.map((emp) => {
                const empId = emp.id || emp._id;
                return (
                  <option key={empId} value={empId}>
                    {emp.name}
                    {emp.employeeId ? ` (${emp.employeeId})` : ""}
                    {emp.department ? ` — ${emp.department}` : ""}
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {/* Attendance Summary & Records */}
      {loading && !summary && !records.length ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10">
          <Loader label="Loading attendance records..." />
        </div>
      ) : error && !records.length ? (
        <div
          role="alert"
          className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-800">
                Unable to load attendance records
              </p>
              <p className="text-sm text-red-700 mt-0.5">{error}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshAll}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <AttendanceSummaryCards summary={summary} />

          <AttendanceTable
            records={records}
            canManage={isAdminOrSuperadmin}
            canRequestCorrection={isEmployee}
            onEditRecord={openEditModal}
            onRequestCorrection={openCorrectionModal}
          />
        </div>
      )}

      {/* Correction Requests Section */}
      <CorrectionList
        corrections={corrections}
        pagination={correctionPagination}
        statusFilter={correctionFilters.status}
        onStatusFilterChange={changeCorrectionStatus}
        onPageChange={changeCorrectionPage}
        canReview={isAdminOrSuperadmin}
        onReviewCorrection={openDecisionDialog}
        loading={correctionsLoading}
        error={correctionsError}
      />

      {/* HR/CEO Create / Edit Attendance Modal */}
      {isAdminOrSuperadmin && (
        <AttendanceFormModal
          isOpen={formModalState.isOpen}
          onClose={closeFormModal}
          mode={formModalState.mode}
          initialRecord={formModalState.record}
          employeesList={employeesList}
          defaultEmployeeId={selectedEmployeeId}
          defaultDate={`${month}-01`}
          submitting={actionLoading}
          error={actionError}
          onSubmit={handleAttendanceFormSubmit}
        />
      )}

      {/* Employee Correction Request Modal */}
      {isEmployee && (
        <CorrectionRequestModal
          isOpen={Boolean(correctionModalRecord)}
          onClose={closeCorrectionModal}
          record={correctionModalRecord}
          submitting={actionLoading}
          error={actionError}
          onSubmit={handleCorrectionSubmit}
        />
      )}

      {/* HR/CEO Correction Decision Dialog */}
      {isAdminOrSuperadmin && (
        <CorrectionDecisionDialog
          isOpen={decisionState.isOpen}
          onClose={closeDecisionDialog}
          correction={decisionState.correction}
          decision={decisionState.decision}
          submitting={actionLoading}
          error={actionError}
          onConfirmDecision={handleConfirmDecision}
        />
      )}

      <p className="text-xs text-slate-500">
        Note: Portal attendance is manually maintained and separate from salary
        and external HR trackers. Only recorded entries appear; unrecorded dates
        are not shown as absences.
      </p>
    </div>
  );
};

export default AttendancePage;