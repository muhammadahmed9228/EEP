import { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Button, Field, Notice, PageHeader } from "../../../shared/components/DesignSystem";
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
  const [templatesAttempt, setTemplatesAttempt] = useState(0);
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
  }, [planType, templatesAttempt]);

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

  const nextStep = templatesError
    ? "Load the goal templates first."
    : !templatesLoading && templates.length < requiredCount
    ? `Ask HR or the CEO to add ${requiredCount - templates.length} more active ${planType} ${requiredCount - templates.length === 1 ? "goal" : "goals"} before you submit.`
    : selectedGoals.length < requiredCount
      ? `Choose ${requiredCount - selectedGoals.length} more ${requiredCount - selectedGoals.length === 1 ? "goal" : "goals"}.`
      : !isPeriodValid
        ? "Check the period."
        : !isSelectionValid
          ? "Use active library goals, and give each one a positive weight adding up to 100%."
          : "Ready to send. You can report progress once it is approved.";

  return (
    <form onSubmit={handleSubmitPlan} className="space-y-5">
      <PageHeader
        title={resubmitPlan ? "Revise goal plan" : "Select Goals"}
        description="Set the period, choose your goals and weights, then send the plan to HR or the CEO for approval."
        back={{ to: "/goals/my", label: "My goals" }}
      />

      {resubmitPlan?.reviewComment && (
        <Notice tone="warning"><span className="font-medium">Changes requested: </span><span className="whitespace-pre-wrap">{resubmitPlan.reviewComment}</span></Notice>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Plan type">
          <select value={planType} onChange={(e) => handleTypeChange(e.target.value)} disabled={Boolean(resubmitPlan)} className="ui-field w-56">
            <option value="monthly">Monthly, 3 goals</option>
            <option value="quarterly">Quarterly, 1 goal</option>
          </select>
        </Field>
        <Field label={planType === "quarterly" ? "Quarter, for example 2026-Q4" : "Month"}>
          <input
            type={planType === "monthly" ? "month" : "text"}
            disabled={Boolean(resubmitPlan)}
            value={period}
            onChange={(e) => { setPeriod(e.target.value); if (validationError) setValidationError(""); }}
            placeholder={planType === "quarterly" ? "2026-Q4" : "2026-11"}
            className="ui-field w-56"
          />
        </Field>
      </div>

      {(validationError || actionError) && <Notice tone="danger">{validationError || actionError}</Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <GoalSelection templates={templates} selectedGoals={selectedGoals} planType={planType} loading={templatesLoading} error={templatesError} onRetry={() => setTemplatesAttempt((n) => n + 1)} onToggleGoal={handleToggleGoal} />
        <section className="ui-panel lg:sticky lg:top-[calc(var(--header-h)+16px)]">
          <GoalWeightEditor selectedGoals={selectedGoals} planType={planType} onWeightChange={handleWeightChange} onRemoveGoal={handleRemoveGoal} />
          <div className="ui-panel-footer space-y-3 p-[18px]">
            <p role="status" className="text-sm text-slate-600">{nextStep}</p>
            <Button type="submit" variant="primary" className="w-full" disabled={!isSelectionValid || actionLoading}>
              {actionLoading ? "Submitting" : resubmitPlan ? "Resubmit for approval" : "Submit for approval"}
            </Button>
          </div>
        </section>
      </div>
    </form>
  );
};

export default SelectGoalsPage;
