import { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Send, AlertCircle } from "lucide-react";
import { fetchGoalLibrary } from "../services/goalService";
import GoalSelection from "../components/GoalSelection";
import GoalWeightEditor from "../components/GoalWeightEditor";
import { submitGoalPlanThunk, clearGoalErrors } from "../goalSlice";

const getDefaultPeriod = (type) => {
  const now = new Date();
  const year = now.getFullYear();
  if (type === "quarterly") {
    const quarter = Math.floor(now.getMonth() / 3) + 1;
    return `${year}-Q${quarter}`;
  }
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const SelectGoalsPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const resubmitPlan = location.state?.resubmitPlan || null;

  const { actionLoading, actionError } = useSelector((state) => state.goals);

  const [planType, setPlanType] = useState(resubmitPlan?.type || "monthly");
  const [period, setPeriod] = useState(
    resubmitPlan?.period || getDefaultPeriod(resubmitPlan?.type || "monthly")
  );
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState("");
  const [selectedGoals, setSelectedGoals] = useState([]);
  const [validationError, setValidationError] = useState("");
  const requiredCount = planType === "quarterly" ? 1 : 3;

  useEffect(() => {
    let active = true;
    const loadActiveTemplates = async () => {
      setTemplatesLoading(true);
      setTemplatesError("");
      try {
        const collected = [];
        let page = 1;
        let totalPages = 1;
        do {
        const res = await fetchGoalLibrary({
          type: planType,
          status: "active",
          page,
          limit: 100,
        });
        collected.push(...(res.data?.goals ?? []));
        totalPages = res.data?.pagination?.totalPages || 1;
        page++;
        } while (active && page <= totalPages);
        if (active) setTemplates(collected);
      } catch (err) {
        if (active) {
          setTemplatesError(err.message || "Failed to load goal templates.");
        }
      } finally {
        if (active) setTemplatesLoading(false);
      }
    };

    loadActiveTemplates();
    return () => {
      active = false;
    };
  }, [planType]);

  useEffect(() => {
    if (resubmitPlan?.goals?.length) {
      setSelectedGoals(
        resubmitPlan.goals.map((g) => ({
          templateId: g.templateId,
          title: g.title,
          kpi: g.kpi,
          target: g.target,
          weight: planType === "quarterly" ? 100 : Number(g.weight) || 0,
        }))
      );
    } else {
      setSelectedGoals([]);
    }
    setValidationError("");
    dispatch(clearGoalErrors());
  }, [planType, resubmitPlan, dispatch]);

  const handleTypeChange = (nextType) => {
    setPlanType(nextType);
    if (!resubmitPlan) {
      setPeriod(getDefaultPeriod(nextType));
    }
  };

  const handleToggleGoal = (tpl) => {
    const id = tpl.id || tpl._id;
    const exists = selectedGoals.some((item) => item.templateId === id);

    if (exists) {
      setSelectedGoals((prev) =>
        prev.filter((item) => item.templateId !== id)
      );
      setValidationError("");
      return;
    }

    const maxCount = planType === "quarterly" ? 1 : 3;
    if (selectedGoals.length >= maxCount) return;

    const defaultWeight = planType === "quarterly" ? 100 : 0;
    setSelectedGoals((prev) => {
      const next = [
      ...prev,
      {
        templateId: id,
        title: tpl.title,
        kpi: tpl.kpi,
        target: tpl.target,
        weight: defaultWeight,
      },
      ];
      if (next.length === maxCount && next.every((g) => !g.weight)) {
        return next.map((g, i) => ({ ...g, weight: i === 0 ? 34 : 33 }));
      }
      return next;
    });
    setValidationError("");
  };

  const handleWeightChange = (templateId, newWeight) => {
    setSelectedGoals((prev) =>
      prev.map((item) =>
        item.templateId === templateId ? { ...item, weight: newWeight } : item
      )
    );
    setValidationError("");
  };

  const handleRemoveGoal = (templateId) => {
    setSelectedGoals((prev) =>
      prev.filter((item) => item.templateId !== templateId)
    );
    setValidationError("");
  };

  const totalWeight = useMemo(
    () =>
      selectedGoals.reduce((sum, item) => sum + (Number(item.weight) || 0), 0),
    [selectedGoals]
  );

  const isPeriodValid = useMemo(() => {
    const trimmed = period.trim();
    if (planType === "quarterly") {
      return /^\d{4}-Q[1-4]$/.test(trimmed);
    }
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed);
  }, [period, planType]);

  const isSelectionValid = useMemo(() => {
    if (!isPeriodValid || templatesLoading || templatesError) return false;
    if (selectedGoals.some((g) => !templates.some((t) => (t.id || t._id) === g.templateId))) return false;
    if (planType === "quarterly") {
      return (
        selectedGoals.length === 1 && Number(selectedGoals[0]?.weight) === 100
      );
    }
    return selectedGoals.length === 3 && Math.round(totalWeight * 100) === 10000 && selectedGoals.every((g) => Number(g.weight) > 0);
  }, [isPeriodValid, planType, selectedGoals, totalWeight, templates, templatesLoading, templatesError]);

  const handleSubmitPlan = async (e) => {
    e.preventDefault();

    if (!isPeriodValid) {
      setValidationError(
        planType === "quarterly"
          ? "Quarterly period must match YYYY-Q1 to YYYY-Q4 (e.g., 2026-Q4)."
          : "Monthly period must match YYYY-MM (e.g., 2026-11)."
      );
      return;
    }

    if (planType === "quarterly" && selectedGoals.length !== 1) {
      setValidationError("Select exactly 1 quarterly goal with 100% weight.");
      return;
    }

    if (planType === "monthly" && selectedGoals.length !== 3) {
      setValidationError("Select exactly 3 monthly goals totaling 100% weight.");
      return;
    }

    if (Math.round(totalWeight * 100) !== 10000 || selectedGoals.some((g) => Number(g.weight) <= 0)) {
      setValidationError("Each goal needs a positive weight; total weight must equal 100%.");
      return;
    }

    const payload = {
      type: planType,
      period: period.trim(),
      goals: selectedGoals.map((g) => ({
        templateId: g.templateId,
        weight: planType === "quarterly" ? 100 : Number(g.weight),
      })),
    };

    const result = await dispatch(submitGoalPlanThunk(payload));

    if (submitGoalPlanThunk.fulfilled.match(result)) {
      toast.success(
        resubmitPlan
          ? "Goal plan resubmitted for approval."
          : "Goal plan submitted for approval."
      );
      navigate("/goals/my");
    } else {
      toast.error(result.payload || "Failed to submit goal plan.");
    }
  };

  return (
    <form onSubmit={handleSubmitPlan} className="space-y-6"><ol aria-label="Goal plan steps" className="flex flex-wrap gap-4 border-b border-slate-200 pb-4 text-xs text-slate-500">{["1. Set period","2. Choose goals","3. Assign weights","4. Review & submit"].map((step,i)=><li key={step} className={i===0||selectedGoals.length>0&&i<3||isSelectionValid&&i===3?"font-semibold text-slate-900":""}>{step}</li>)}</ol>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {resubmitPlan ? "Resubmit Goal Plan" : "Select Goals"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose your period and goals, then send your plan to HR/CEO for approval.
          </p>
        </div>

        <button
          type="submit"
          disabled={!isSelectionValid || actionLoading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Send className="h-4 w-4" />
          {actionLoading
            ? "Submitting..."
            : resubmitPlan
              ? "Resubmit for Approval"
              : "Submit for Approval"}
        </button>
      </div>

      {resubmitPlan?.reviewComment && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <span className="font-semibold">Previous Rejection Reason: </span>
          <span>{resubmitPlan.reviewComment}</span>
        </div>
      )}

      {/* Period & Plan Type Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Plan Type
          </label>
          <select
            value={planType}
            onChange={(e) => handleTypeChange(e.target.value)}
            disabled={Boolean(resubmitPlan)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
          >
            <option value="monthly">Monthly (3 goals · 100% total)</option>
            <option value="quarterly">Quarterly (1 goal · 100% weight)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            {planType === "quarterly" ? "Quarter (for example, 2026-Q4)" : "Month"}
          </label>
          <input
            type={planType === "monthly" ? "month" : "text"}
            disabled={Boolean(resubmitPlan)}
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              if (validationError) setValidationError("");
            }}
            placeholder={planType === "quarterly" ? "2026-Q4" : "2026-11"}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      <div role="status" aria-live="polite" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
        {!templatesLoading && !templatesError && templates.length < requiredCount
          ? `Ask HR/CEO to add ${requiredCount - templates.length} more active ${planType} goal(s) before submitting.`
          : selectedGoals.length < requiredCount
            ? `Next: choose ${requiredCount - selectedGoals.length} more goal(s).`
            : !isSelectionValid
              ? "Next: use active library goals, check the period, and set positive weights totaling 100%."
              : "Ready to submit. After approval, update progress from My Goals."}
      </div>

      {(validationError || actionError || templatesError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{validationError || actionError || templatesError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <GoalSelection
            templates={templates}
            selectedGoals={selectedGoals}
            planType={planType}
            loading={templatesLoading}
            onToggleGoal={handleToggleGoal}
          />
        </div>

        <div className="lg:col-span-5">
          <GoalWeightEditor
            selectedGoals={selectedGoals}
            planType={planType}
            onWeightChange={handleWeightChange}
            onRemoveGoal={handleRemoveGoal}
          />
          <button type="submit" disabled={!isSelectionValid || actionLoading || templatesLoading} className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50">
            {actionLoading ? "Submitting..." : "Send for approval"}
          </button>
        </div>
      </div>
    </form>
  );
};

export default SelectGoalsPage;
