import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import Loader from "../../../shared/components/Loader";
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
          : "Goal plan rejected."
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

  if (planDetailsLoading && !selectedPlan) {
    return <Loader label="Loading goal plan details..." />;
  }

  if (error && !selectedPlan) {
    return (
      <div className="space-y-4">
        <Link
          to={isReviewer ? "/goals/approvals" : "/goals/my"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Plans
        </Link>
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <p className="text-sm text-red-600 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => dispatch(getGoalPlanByIdThunk(id))}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!selectedPlan) return null;

  const isPending = selectedPlan.status === "pending";
  const isApproved = selectedPlan.status === "approved";

  return (
    <div className="space-y-6"><h1>Goal plan</h1>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to={isReviewer ? "/goals/approvals" : "/goals/my"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {isReviewer ? "Back to Approvals Queue" : "Back to My Goals"}
        </Link>

        {isReviewer && isPending && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenDecision("rejected")}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
            >
              <XCircle className="h-4 w-4" />
              Reject
            </button>
            <button
              type="button"
              onClick={() => handleOpenDecision("approved")}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve
            </button>
          </div>
        )}
      </div>

      {/* Metadata Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div>
          <span className="text-slate-500 block">Plan Type</span>
          <span className="font-semibold text-slate-900 capitalize mt-0.5 block">
            {selectedPlan.type}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Reporting Period</span>
          <span className="font-semibold text-slate-900 mt-0.5 block">
            {selectedPlan.period}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Revision</span>
          <span className="font-semibold text-slate-900 mt-0.5 block">
            #{selectedPlan.revision || 1}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Reviewed At</span>
          <span className="font-semibold text-slate-900 mt-0.5 block">
            {selectedPlan.reviewedAt
              ? new Date(selectedPlan.reviewedAt).toLocaleString()
              : "—"}
          </span>
        </div>
      </div>

      <GoalPlanCard
        plan={selectedPlan}
        showEmployee={isReviewer}
        onResubmit={isEmployee ? handleResubmit : undefined}
      >
        {isEmployee && (
          <div className="space-y-3 pt-2">
            <p className="text-xs font-semibold text-slate-700">
              Goal Progress & Notes
            </p>
            {(selectedPlan.goals || []).map((g, idx) => (
              <GoalProgressForm
                key={g.templateId || idx}
                goal={g}
                isApprovedPlan={isApproved}
                loading={actionLoading && savingGoalId === g.templateId}
                onSave={handleSaveProgress}
              />
            ))}
          </div>
        )}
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