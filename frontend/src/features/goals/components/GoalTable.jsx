import ActionMenu from "../../../shared/components/ActionMenu";
import { Button, EmptyState, ErrorState, StatusBadge, TableSkeleton, Tag } from "../../../shared/components/DesignSystem";

const GoalTable = ({ goals, loading, error, canManage = false, filtered = false, onView, onEdit, onToggleStatus, onDelete, onRetry, onReset, onCreate }) => {
  if (loading) return <TableSkeleton label="Loading goal library" />;
  if (error) return <ErrorState title="The goal library could not load" message={error} onRetry={onRetry} />;
  if (!goals.length) {
    return (
      <EmptyState
        title="No goal templates found"
        action={filtered ? <Button onClick={onReset}>Clear filters</Button> : canManage && <Button onClick={onCreate}>Create the first template</Button>}
      >
        {filtered
          ? "Nothing matches the current search and filters."
          : canManage
            ? "Employees need at least 3 monthly templates or 1 quarterly template before they can submit a plan."
            : "HR or the CEO has not published any goals yet. Ask them to add templates before you build a plan."}
      </EmptyState>
    );
  }

  return (
    <table role="table" className="ui-table responsive-records md:table-fixed">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" className="w-[30%] xl:w-[34%]">Goal</th>
          <th role="columnheader" className="w-[14%] xl:w-[11%]">Plan type</th>
          <th role="columnheader">Measured by</th>
          <th role="columnheader">Target</th>
          {canManage && <th role="columnheader" className="w-[14%] xl:w-[11%]">Status</th>}
          <th role="columnheader" className="w-14"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {goals.map((goal) => {
          const isArchived = goal.status === "archived";
          return (
            <tr role="row" key={goal.id || goal._id} className={isArchived ? "text-slate-500" : ""}>
              <td role="cell" className="record-main">
                <button type="button" onClick={() => onView(goal)} title={goal.title} className="cell-title block max-w-full truncate text-left hover:underline">{goal.title}</button>
                <span className="block truncate text-xs text-slate-500">{goal.category || "Uncategorised"}</span>
              </td>
              <td role="cell" data-label="Plan type"><Tag tone={goal.type === "quarterly" ? "brand" : undefined}><span className="capitalize">{goal.type}</span></Tag></td>
              <td role="cell" data-label="Measured by"><span className="line-clamp-2 text-slate-600" title={goal.kpi}>{goal.kpi}</span></td>
              <td role="cell" data-label="Target"><span className="line-clamp-2 font-semibold" title={goal.target}>{goal.target}</span></td>
              {canManage && <td role="cell" data-label="Status"><StatusBadge label={isArchived ? "Archived" : "Active"} tone={isArchived ? "neutral" : "success"} /></td>}
              <td role="cell" className="record-menu text-right">
                <ActionMenu
                  label={"Goal actions: " + goal.title}
                  items={[
                    { label: "View details", onClick: () => onView(goal) },
                    canManage && { label: "Edit template", disabled: isArchived, onClick: () => onEdit(goal) },
                    canManage && { label: isArchived ? "Reactivate template" : "Archive template", onClick: () => onToggleStatus(goal) },
                    canManage && { label: "Delete template", danger: true, onClick: () => onDelete(goal) },
                  ]}
                />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export default GoalTable;
