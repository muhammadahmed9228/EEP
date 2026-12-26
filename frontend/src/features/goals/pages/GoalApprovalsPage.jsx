import { Button, EmptyState, ErrorState, PageHeader, Segmented, StatusBadge, TableSkeleton } from "../../../shared/components/DesignSystem";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import WeightBar, { weightShade } from "../components/WeightBar";
import EmployeeAvatar from "../../../shared/components/EmployeeAvatar";
import useGoalPlans from "../hooks/useGoalPlans";

import GoalApprovalDialog from "../components/GoalApprovalDialog";
import Pagination from "../../../shared/components/Pagination";
import { decideGoalPlanThunk, clearGoalErrors } from "../goalSlice";
import { planStatus } from "../goalStatus";

const statusOptions = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Changes requested" },
  { value: "", label: "All" },
];

const emptyStates = {
  pending: ["Nothing is waiting for review", "New and resubmitted plans appear here as soon as an employee sends them."],
  approved: ["No approved plans yet", "Plans you approve are listed here and start counting toward WES."],
  rejected: ["No plans need changes", "Plans you send back stay here until the employee resubmits them."],
  "": ["No goal plans yet", "Employees create plans from the Goal Library. Check that it has at least 3 monthly templates."],
};

const GoalApprovalsPage = () => {
  const dispatch = useDispatch();
  const { actionLoading, actionError } = useSelector((state) => state.goals);

  const {
    plans,
    pagination,
    filters,
    loading,
    error,
    loadAllPlans,
    updatePlansFilters,
    changePlansPage,
  } = useGoalPlans({ mode: "all", autoFetch: false });

  const [queueReady,setQueueReady]=useState(false);
  useEffect(()=>{updatePlansFilters({status:"pending"});setQueueReady(true);},[updatePlansFilters]);
  useEffect(()=>{if(queueReady)loadAllPlans();},[queueReady,loadAllPlans,filters.type,filters.status,filters.period,pagination.page,pagination.limit]);
  const [reviewingPlan, setReviewingPlan] = useState(null);

  const handleOpenReview = (plan) => {
    dispatch(clearGoalErrors());
    setReviewingPlan(plan);
  };

  const handleCloseReview = () => {
    if (actionLoading) return;
    setReviewingPlan(null);
    dispatch(clearGoalErrors());
  };

  const handleDecisionSubmit = async (payload) => {
    if (!reviewingPlan) return;
    const planId = reviewingPlan.id || reviewingPlan._id;

    const result = await dispatch(
      decideGoalPlanThunk({ id: planId, payload })
    );

    if (decideGoalPlanThunk.fulfilled.match(result)) {
      toast.success(
        payload.decision === "approved"
          ? "Goal plan approved."
          : "Goal plan sent back with your feedback."
      );
      setReviewingPlan(null);
      loadAllPlans();
    } else {
      toast.error(result.payload || "Failed to update plan decision.");
    }
  };

  const hasFilters = Boolean(filters.type || filters.period);
  const clearFilters = () => updatePlansFilters({ type: "", period: "" });
  const [emptyTitle, emptyText] = emptyStates[filters.status] || emptyStates[""];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Goal approvals"
        description="Check each plan's goals and weights, then approve it or ask for changes. Approved monthly plans count toward WES."
        actions={<Link className="ui-button" to="/goals/library">Goal library</Link>}
      />

      <div className="ui-panel" aria-busy={loading}>
        <div className="ui-toolbar">
          <Segmented label="Plan status" value={filters.status} onChange={(status) => updatePlansFilters({ status })} options={statusOptions.map((option) => (option.value === filters.status && !loading && !error ? { ...option, count: pagination.total } : option))} />
          <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
            {hasFilters && <Button variant="ghost" onClick={clearFilters}>Clear filters</Button>}
            <select value={filters.type} onChange={(e) => updatePlansFilters({ type: e.target.value })} aria-label="Filter by plan type" className="ui-field">
              <option value="">All plan types</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
            </select>
            <input type="text" value={filters.period} onChange={(e) => updatePlansFilters({ period: e.target.value.trim() })} placeholder="2026-12 or 2026-Q4" aria-label="Filter by reporting period" className="ui-field w-44" />
          </div>
        </div>

        {(loading || !queueReady) && !plans.length ? (
          <TableSkeleton label="Loading goal plans" />
        ) : error && !plans.length ? (
          <ErrorState title="Goal plans could not load" message={error} onRetry={loadAllPlans} />
        ) : !plans.length ? (
          hasFilters
            ? <EmptyState title="No plans match these filters" action={<Button onClick={clearFilters}>Clear filters</Button>}>Try another plan type or period.</EmptyState>
            : <EmptyState title={emptyTitle}>{emptyText}</EmptyState>
        ) : (
          <table role="table" className="ui-table responsive-records md:table-fixed">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" className="w-[22%] xl:w-[26%]">Employee</th>
                <th role="columnheader" className="w-[12%] xl:w-[13%]">Period</th>
                <th role="columnheader">Goals and weights</th>
                <th role="columnheader" className="w-[21%] xl:w-[16%]">Status</th>
                <th role="columnheader" className="w-32"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {plans.map((plan) => {
                const id = plan.id || plan._id;
                const date = plan.status === "pending" ? plan.createdAt : plan.reviewedAt;
                return (
                  <tr role="row" key={id}>
                    <td role="cell" className="record-main">
                      <div className="flex min-w-0 items-center gap-3">
                        <EmployeeAvatar name={plan.employee?.name} size="h-9 w-9" />
                        <div className="min-w-0">
                          <span className="cell-title block truncate">{plan.employee?.name || "Employee"}</span>
                          <span className="block truncate text-xs text-slate-500">{plan.employee?.department || plan.employee?.email}</span>
                        </div>
                      </div>
                    </td>
                    <td role="cell" data-label="Period"><span className="font-semibold">{plan.period}</span><span className="block text-xs text-slate-500 capitalize">{plan.type}</span></td>
                    <td role="cell" data-label="Goals and weights" className="record-full">
                      <WeightBar goals={plan.goals} />
                      <ul className="mt-2 space-y-1 text-[12.5px] text-slate-600">
                        {(plan.goals || []).map((goal, index) => (
                          <li key={goal.templateId || index} className="flex items-center gap-2">
                            <i aria-hidden="true" className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: weightShade(index) }} />
                            <span className="w-9 shrink-0 font-semibold text-slate-900 tabular-nums">{goal.weight}%</span>
                            <span className="min-w-0 truncate" title={goal.title}>{goal.title}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td role="cell" data-label="Status">
                      <StatusBadge {...planStatus(plan.status)} />
                      {date && <span className="block text-xs text-slate-500">{plan.status === "pending" ? "Submitted" : "Reviewed"} {new Date(date).toLocaleDateString([], { month: "short", day: "numeric" })}</span>}
                    </td>
                    <td role="cell" className="record-full text-right">
                      {plan.status === "pending"
                        ? <Button onClick={() => handleOpenReview(plan)}>Review plan</Button>
                        : <Link className="ui-link" to={"/goals/plans/" + id}>View plan</Link>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {plans.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            loading={loading}
            onPageChange={changePlansPage}
          />
        )}
      </div>

      <GoalApprovalDialog
        isOpen={Boolean(reviewingPlan)}
        plan={reviewingPlan}
        onClose={handleCloseReview}
        onSubmit={handleDecisionSubmit}
        loading={actionLoading}
        apiError={actionError}
      />
    </div>
  );
};

export default GoalApprovalsPage;
