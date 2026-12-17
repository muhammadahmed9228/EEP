import { useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { CheckCircle2, XCircle } from "lucide-react";
import useGoalPlans from "../hooks/useGoalPlans";
import GoalPlanCard from "../components/GoalPlanCard";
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
  } = useGoalPlans({ mode: "all" });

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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Goal Approvals
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Check the goals and weights. Approve the plan or request changes with feedback.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <span className="text-slate-600">Next: review plans awaiting approval.</span>
        <button type="button" onClick={() => updatePlansFilters({ status: "pending" })} className="rounded-lg bg-slate-900 px-3 py-2 text-white">Show awaiting review</button>
        <Link to="/goals/library" className="text-slate-700 underline">Manage goal library</Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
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
      </div>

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
        <div className="space-y-5">
          {plans.map((plan) => {
            const planId = plan.id || plan._id;
            const isPending = plan.status === "pending";

            return (
              <GoalPlanCard key={planId} plan={plan} showEmployee>
                {isPending && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenReview(plan, "rejected")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Request changes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenReview(plan, "approved")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Plan
                    </button>
                  </div>
                )}
              </GoalPlanCard>
            );
          })}
        </div>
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
