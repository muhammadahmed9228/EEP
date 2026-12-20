import Disclosure from '../../../shared/components/Disclosure';
import { PageHeader, Button } from "../../../shared/components/DesignSystem";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import EmployeeAvatar from "../../../shared/components/EmployeeAvatar";
import useGoalPlans from "../hooks/useGoalPlans";

import GoalApprovalDialog from "../components/GoalApprovalDialog";
import Pagination from "../../../shared/components/Pagination";
import Loader from "../../../shared/components/Loader";
import { decideGoalPlanThunk, clearGoalErrors } from "../goalSlice";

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
    resetPlansFilters,
  } = useGoalPlans({ mode: "all", autoFetch: false });

  const [queueReady,setQueueReady]=useState(false);
  useEffect(()=>{updatePlansFilters({status:"pending"});setQueueReady(true);},[updatePlansFilters]);
  useEffect(()=>{if(queueReady)loadAllPlans();},[queueReady,loadAllPlans,filters.type,filters.status,filters.period,pagination.page,pagination.limit]);
  const [reviewingPlan, setReviewingPlan] = useState(null);
  const [initialDecision, setInitialDecision] = useState("approved");

  const handleOpenReview = (plan, decision = "approved") => {
    dispatch(clearGoalErrors());
    setReviewingPlan(plan);
    setInitialDecision(decision);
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
          : "Goal plan rejected with feedback."
      );
      setReviewingPlan(null);
      loadAllPlans();
    } else {
      toast.error(result.payload || "Failed to update plan decision.");
    }
  };

  const hasFilters = Boolean(filters.type || filters.status || filters.period);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Performance / Review queue" title="Goal approvals" description="Review each employee's goals, weighting and feedback before approving." actions={<><Button onClick={()=>updatePlansFilters({status:"pending"})}>Awaiting review</Button><Link className="ui-button" to="/goals/library">Goal library</Link></>}/>

      {/* Filters */}
      <Disclosure desktopOpen title="Plan filters" className="min-w-0"><div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
        <select
          value={filters.type}
          onChange={(e) => updatePlansFilters({ type: e.target.value })}
          aria-label="Filter by plan type"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="">All Plan Types</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) => updatePlansFilters({ status: e.target.value })}
          aria-label="Filter by plan status"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <input
          type="text"
          value={filters.period}
          onChange={(e) => updatePlansFilters({ period: e.target.value.trim() })}
          placeholder="Period (e.g., 2026-11 or 2026-Q4)"
          aria-label="Filter by reporting period"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 sm:w-64"
        />

        {hasFilters && (
          <button
            type="button"
            onClick={resetPlansFilters}
            className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Reset
          </button>
        )}
      </div></Disclosure>

      {loading && !plans.length ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <Loader label="Loading employee goal plans..." />
        </div>
      ) : error && !plans.length ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <p className="text-sm text-red-600 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => loadAllPlans()}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : !plans.length ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            No goal plans match these filters
          </p>
          <p className="text-xs text-slate-500">
            Employee goal submissions will appear here for review.
          </p>
        </div>
      ) : (
        <div className="ui-panel overflow-x-auto"><table role="table" className="responsive-records w-full text-left"><thead role="rowgroup" className="bg-slate-50 text-slate-500"><tr role="row">{['Employee','Period','Plan','Status','Submitted',''].map((label,i)=><th role="columnheader" key={i} className="px-4 py-3">{label}</th>)}</tr></thead><tbody role="rowgroup" className="divide-y divide-slate-100">{plans.map(plan=><tr role="row" key={plan.id||plan._id}><td role="cell" className="record-main px-4 py-3"><div className="flex items-center gap-3"><EmployeeAvatar name={plan.employee?.name}/><div><span className="block font-medium">{plan.employee?.name||'Employee'}</span><span className="text-xs text-slate-500">{plan.employee?.department||plan.employee?.email}</span></div></div></td><td role="cell" data-label="Period" className="whitespace-nowrap px-4 py-3">{plan.period}</td><td role="cell" data-label="Plan" className="px-4 py-3 capitalize">{plan.type}</td><td role="cell" data-label="Status" className="px-4 py-3 capitalize">{plan.status==='pending'?'Awaiting review':plan.status}</td><td role="cell" data-label="Submitted" className="whitespace-nowrap px-4 py-3 text-slate-500">{plan.createdAt?new Date(plan.createdAt).toLocaleDateString():'Unavailable'}</td><td role="cell" className="record-full px-4 py-3">{plan.status==='pending'?<button className="ui-button ui-button-primary" onClick={()=>handleOpenReview(plan)}>Review plan</button>:<Link className="text-sm underline" to={'/goals/plans/'+(plan.id||plan._id)}>View plan</Link>}</td></tr>)}</tbody></table></div>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        limit={pagination.limit}
        onPageChange={changePlansPage}
      />

      <GoalApprovalDialog
        isOpen={Boolean(reviewingPlan)}
        plan={reviewingPlan}
        initialDecision={initialDecision}
        onClose={handleCloseReview}
        onSubmit={handleDecisionSubmit}
        loading={actionLoading}
        apiError={actionError}
      />
    </div>
  );
};

export default GoalApprovalsPage;
