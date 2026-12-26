import { EmptyState, ErrorState, TableSkeleton } from "../../../shared/components/DesignSystem";

const GoalSelection = ({ templates = [], selectedGoals = [], planType = "monthly", loading = false, error = "", onRetry, onToggleGoal }) => {
  const maxSelectable = planType === "quarterly" ? 1 : 3;
  const selectedIds = new Set(selectedGoals.map((item) => item.templateId || item.id || item._id));
  const full = selectedGoals.length >= maxSelectable;

  return (
    <section className="ui-panel">
      <div className="ui-panel-header">
        <div>
          <h2 className="ui-section-title">Choose {maxSelectable === 1 ? "1 quarterly goal" : "3 monthly goals"}</h2>
          <p className="text-xs text-slate-500">{full ? "To swap a goal, clear one first." : "Only active templates from the Goal Library are listed."}</p>
        </div>
        <span className="ui-tag tabular-nums" data-tone={full ? "ink" : undefined}>{selectedGoals.length} of {maxSelectable} selected</span>
      </div>
      {loading ? (
        <TableSkeleton label={`Loading ${planType} goal templates`} />
      ) : error ? (
        <ErrorState title="Goal templates could not load" message={error} onRetry={onRetry} />
      ) : !templates.length ? (
        <EmptyState title={`No active ${planType} goals to choose from`}>Ask HR or the CEO to publish {planType} templates in the Goal Library.</EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100">
          {templates.map((template) => {
            const id = template.id || template._id;
            const selected = selectedIds.has(id);
            const blocked = full && !selected;
            return (
              <li key={id}>
                <label className={`flex items-start gap-3.5 px-[18px] py-3.5 transition-colors duration-150 ${selected ? "cursor-pointer bg-brand-50 shadow-[inset_3px_0_0_var(--brand)]" : blocked ? "opacity-55" : "cursor-pointer hover:bg-slate-50"}`}>
                  <input type="checkbox" checked={selected} disabled={blocked} onChange={() => onToggleGoal(template)} className="mt-0.5 h-4 w-4 shrink-0 accent-navy-900" />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="cell-title">{template.title}</span>
                      {template.category && <span className="text-xs text-slate-500">{template.category}</span>}
                    </span>
                    <span className="block text-xs text-slate-600">{template.kpi}, target {template.target}</span>
                    {template.description && <span className="mt-0.5 line-clamp-2 text-xs text-slate-500">{template.description}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default GoalSelection;
