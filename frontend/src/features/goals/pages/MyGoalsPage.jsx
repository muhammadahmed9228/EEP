import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Target } from "lucide-react";
import useGoalPlans from "../hooks/useGoalPlans";
import GoalPlanCard from "../components/GoalPlanCard";
import GoalProgressForm from "../components/GoalProgressForm";
import Loader from "../../../shared/components/Loader";
import { updateGoalProgressThunk } from "../goalSlice";

const MyGoalsPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { plans, loading, error, loadMyPlans } = useGoalPlans({
    mode: "my",
  });
  const { actionLoading } = useSelector((state) => state.goals);

  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [savingKey, setSavingKey] = useState(null);

  const filteredPlans = plans.filter((plan) => {
    if (typeFilter && plan.type !== typeFilter) return false;
    if (statusFilter && plan.status !== statusFilter) return false;
    return true;
  });

  const handleSaveProgress = async (plan, progressPayload) => {
    const planId = plan.id || plan._id;
    const key = `${planId}-${progressPayload.templateId}`;
    setSavingKey(key);

    const result = await dispatch(
      updateGoalProgressThunk({ id: planId, payload: progressPayload })
    );

    setSavingKey(null);

    if (updateGoalProgressThunk.fulfilled.match(result)) {
      toast.success("Goal progress saved.");
      loadMyPlans();
    } else {
      toast.error(result.payload || "Failed to save progress.");
    }
  };

  const handleResubmit = (plan) => {
    navigate("/goals/select", {
      state: { resubmitPlan: plan },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Goals & Progress
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose goals, wait for approval, then keep your progress up to date.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/goals/select")}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Target className="h-4 w-4" />
          Create a plan
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter plans by type"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="">All Plan Types</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter plans by status"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading && !plans.length ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <Loader label="Loading your goal plans..." />
        </div>
      ) : error && !plans.length ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <p className="text-sm text-red-600 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => loadMyPlans()}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : !filteredPlans.length ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            No goal plans found
          </p>
          <p className="text-xs text-slate-500">
            Select active templates from the Goal Library to create your first
            monthly or quarterly plan.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPlans.map((plan) => {
            const planId = plan.id || plan._id;
            const isApproved = plan.status === "approved";

            return (
              <GoalPlanCard
                key={planId}
                plan={plan}
                onResubmit={handleResubmit}
              >
                <div className="space-y-3 pt-2">
                  <p className="text-sm text-slate-600">
                    {isApproved ? "Next: update progress as you complete work." : plan.status === "rejected" ? "Next: read the feedback and revise your plan." : "Waiting for HR/CEO approval. You can update progress after approval."}
                  </p>
                  {isApproved && <details className="rounded-lg border border-slate-200 p-3">
                    <summary className="cursor-pointer text-sm font-semibold text-slate-900">Update progress</summary>
                  {(plan.goals || []).map((g, idx) => {
                    const key = `${planId}-${g.templateId}`;
                    return (
                      <GoalProgressForm
                        key={g.templateId || idx}
                        goal={g}
                        isApprovedPlan={isApproved}
                        loading={actionLoading && savingKey === key}
                        onSave={(payload) => handleSaveProgress(plan, payload)}
                      />
                    );
                  })}
                  </details>}
                </div>
              </GoalPlanCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyGoalsPage;
