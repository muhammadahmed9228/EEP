import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Plus } from "lucide-react";
import useGoalPlans from "../hooks/useGoalPlans";
import GoalPlanCard from "../components/GoalPlanCard";
import GoalProgressForm from "../components/GoalProgressForm";
import { Button, EmptyState, ErrorState, PageHeader, Segmented, TableSkeleton } from "../../../shared/components/DesignSystem";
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

  const count = (status) => plans.filter((plan) => plan.status === status).length;
  const statusOptions = [
    { value: "", label: "All", count: plans.length },
    { value: "approved", label: "Approved", count: count("approved") },
    { value: "pending", label: "Awaiting review", count: count("pending") },
    { value: "rejected", label: "Changes requested", count: count("rejected") },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Goals"
        description="Your plans, their approval status, and the progress you have reported."
        actions={<Link to="/goals/select" className="ui-button ui-button-primary"><Plus className="h-4 w-4" />Create a plan</Link>}
      />

      {plans.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Plan status" value={statusFilter} onChange={setStatusFilter} options={statusOptions} />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter plans by type" className="ui-field">
            <option value="">All plan types</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
          </select>
        </div>
      )}

      {loading && !plans.length ? (
        <div className="ui-panel"><TableSkeleton label="Loading your goal plans" rows={4} /></div>
      ) : error && !plans.length ? (
        <div className="ui-panel"><ErrorState title="Your plans could not load" message={error} onRetry={loadMyPlans} /></div>
      ) : !plans.length ? (
        <div className="ui-panel">
          <EmptyState title="You have no goal plans yet" action={<Link to="/goals/select" className="ui-button">Create a plan</Link>}>
            Choose 3 monthly goals and send them for approval. WES cannot be calculated without an approved monthly plan.
          </EmptyState>
        </div>
      ) : !filteredPlans.length ? (
        <div className="ui-panel">
          <EmptyState title="No plans match these filters" action={<Button onClick={() => { setStatusFilter(""); setTypeFilter(""); }}>Clear filters</Button>} />
        </div>
      ) : (
        filteredPlans.map((plan) => {
          const planId = plan.id || plan._id;
          return (
            <GoalPlanCard key={planId} plan={plan} onResubmit={handleResubmit}>
              {plan.status === "approved" ? (
                <details>
                  <summary>Update progress</summary>
                  <div className="divide-y divide-slate-100">
                    {(plan.goals || []).map((g, idx) => (
                      <GoalProgressForm
                        key={g.templateId || idx}
                        goal={g}
                        isApprovedPlan
                        loading={actionLoading && savingKey === `${planId}-${g.templateId}`}
                        onSave={(payload) => handleSaveProgress(plan, payload)}
                      />
                    ))}
                  </div>
                </details>
              ) : (
                <p className="text-sm text-slate-500">
                  {plan.status === "rejected" ? "Read the feedback, then revise the plan and send it again." : "Waiting for HR or the CEO. You can report progress once it is approved."}
                </p>
              )}
            </GoalPlanCard>
          );
        })
      )}
    </div>
  );
};

export default MyGoalsPage;
