import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { ROLES } from "../../../shared/constants/roles";
import { Button, ErrorState, PageHeader, TableSkeleton } from "../../../shared/components/DesignSystem";
import GoalPlanCard from "../components/GoalPlanCard";
import GoalProgressForm from "../components/GoalProgressForm";
import GoalApprovalDialog from "../components/GoalApprovalDialog";
import {
  getGoalPlanByIdThunk,
  decideGoalPlanThunk,
  updateGoalProgressThunk,
  clearSelectedPlan,
  clearGoalErrors,
} from "../goalSlice";

const GoalPlanDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    selectedPlan,
    planDetailsLoading,
    actionLoading,
    actionError,
    error,
  } = useSelector((state) => state.goals);

  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
  const [initialDecision, setInitialDecision] = useState("approved");
  const [savingGoalId, setSavingGoalId] = useState(null);

  const isReviewer =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;
  const isEmployee = user?.role === ROLES.EMPLOYEE;

  useEffect(() => {
    if (id) {
      dispatch(getGoalPlanByIdThunk(id));
    }
    return () => {
      dispatch(clearSelectedPlan());
    };
  }, [id, dispatch]);

  const handleOpenDecision = (decision) => {
    dispatch(clearGoalErrors());
    setInitialDecision(decision);
    setApprovalDialogOpen(true);
  };

  const handleDecisionSubmit = async (payload) => {
    const planId = selectedPlan?.id || selectedPlan?._id || id;
    const result = await dispatch(
      decideGoalPlanThunk({ id: planId, payload })
    );

    if (decideGoalPlanThunk.fulfilled.match(result)) {
      toast.success(
        payload.decision === "approved"
          ? "Goal plan approved."
          : "Goal plan sent back with your feedback."
      );
      setApprovalDialogOpen(false);
      dispatch(getGoalPlanByIdThunk(id));
    } else {
      toast.error(result.payload || "Failed to record decision.");
    }
  };

  const handleSaveProgress = async (progressPayload) => {
    const planId = selectedPlan?.id || selectedPlan?._id || id;
    setSavingGoalId(progressPayload.templateId);

    const result = await dispatch(
      updateGoalProgressThunk({ id: planId, payload: progressPayload })
    );

    setSavingGoalId(null);

    if (updateGoalProgressThunk.fulfilled.match(result)) {
      toast.success("Goal progress saved.");
      dispatch(getGoalPlanByIdThunk(id));
    } else {
      toast.error(result.payload || "Failed to update progress.");
    }
  };

  const handleResubmit = (plan) => {
    navigate("/goals/select", {
      state: { resubmitPlan: plan },
    });
  };

  const back = isReviewer ? { to: "/goals/approvals", label: "Goal approvals" } : { to: "/goals/my", label: "My goals" };

  if (!selectedPlan) {
    return (
      <div className="space-y-5">
        <PageHeader title="Goal plan" back={back} />
        <div className="ui-panel">
          {error && !planDetailsLoading
            ? <ErrorState title="This plan could not load" message={error} onRetry={() => dispatch(getGoalPlanByIdThunk(id))} />
            : <TableSkeleton label="Loading goal plan" rows={4} />}
        </div>
      </div>
    );
  }

  const isPending = selectedPlan.status === "pending";
  const isApproved = selectedPlan.status === "approved";
  const reviewed = selectedPlan.reviewedAt ? `Reviewed ${new Date(selectedPlan.reviewedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "Not reviewed yet";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Goal plan"
        description={`${reviewed}. Revision ${selectedPlan.revision || 1}.`}
        back={back}
        actions={isReviewer && isPending && (
          <>
            <Button onClick={() => handleOpenDecision("rejected")}>Request changes</Button>
            <Button variant="primary" onClick={() => handleOpenDecision("approved")}>Approve plan</Button>
          </>
        )}
      />

      <GoalPlanCard plan={selectedPlan} showEmployee={isReviewer} linkToDetails={false} onResubmit={isEmployee ? handleResubmit : undefined}>
        {isEmployee && (isApproved ? (
          <>
            <h3 className="ui-section-title">Update progress</h3>
            <div className="divide-y divide-slate-100">
              {(selectedPlan.goals || []).map((g, idx) => (
                <GoalProgressForm key={g.templateId || idx} goal={g} isApprovedPlan loading={actionLoading && savingGoalId === g.templateId} onSave={handleSaveProgress} />
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">You can report progress once HR or the CEO approves this plan.</p>
        ))}
      </GoalPlanCard>

      {isReviewer && (
        <GoalApprovalDialog
          isOpen={approvalDialogOpen}
          plan={selectedPlan}
          initialDecision={initialDecision}
          onClose={() => setApprovalDialogOpen(false)}
          onSubmit={handleDecisionSubmit}
          loading={actionLoading}
          apiError={actionError}
        />
      )}
    </div>
  );
};

export default GoalPlanDetailsPage;
