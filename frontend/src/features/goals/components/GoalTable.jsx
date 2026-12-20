import ActionMenu from "../../../shared/components/ActionMenu";
import Loader from "../../../shared/components/Loader";

const GoalTable = ({
  goals,
  loading,
  error,
  canManage = false,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
  onRetry,
}) => {
  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <Loader label="Loading goal library..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
        <p className="text-sm text-red-600 font-medium">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  if (!goals.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-900">
          No goal templates found
        </p>
        <p className="text-xs text-slate-500">
          Try clearing filters or create a new monthly/quarterly goal template.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table role="table" className="responsive-records min-w-full divide-y divide-slate-200 text-sm">
          <thead role="rowgroup" className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr role="row">
              <th role="columnheader" className="px-4 py-3.5">Title</th>
              <th role="columnheader" className="px-4 py-3.5">Type</th>
              <th role="columnheader" className="px-4 py-3.5">KPI</th>
              <th role="columnheader" className="px-4 py-3.5">Target</th>
              <th role="columnheader" className="px-4 py-3.5">Category</th>
              {canManage && <th role="columnheader" className="px-4 py-3.5">Status</th>}
              <th role="columnheader" className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody role="rowgroup" className="divide-y divide-slate-200 bg-white">
            {goals.map((goal) => {
              const goalId = goal.id || goal._id;
              const isArchived = goal.status === "archived";

              return (
                <tr role="row" key={goalId} className="hover:bg-slate-50 transition-colors">
                  <td role="cell" className="record-main px-4 py-3.5 font-medium text-slate-900">
                    <div className="max-w-xs truncate" title={goal.title}>
                      {goal.title}
                    </div>
                  </td>

                  <td role="cell" data-label="Type" className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium capitalize ${
                        goal.type === "quarterly"
                          ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                          : "bg-sky-50 text-sky-700 border border-sky-200"
                      }`}
                    >
                      {goal.type}
                    </span>
                  </td>

                  <td role="cell" data-label="KPI" className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {goal.kpi}
                  </td>

                  <td role="cell" data-label="Target" className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {goal.target}
                  </td>

                  <td role="cell" data-label="Category" className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {goal.category || "—"}
                  </td>

                  {canManage && (
                    <td role="cell" data-label="Status" className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          !isArchived
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {goal.status || "active"}
                      </span>
                    </td>
                  )}

                  <td role="cell" className="record-menu px-4 py-3.5 whitespace-nowrap text-right">
                    <ActionMenu label={'Goal actions: '+goal.title} items={[{label:'View details',onClick:()=>onView(goal)},canManage&&{label:'Edit template',disabled:isArchived,onClick:()=>onEdit(goal)},canManage&&{label:isArchived?'Reactivate template':'Archive template',onClick:()=>onToggleStatus(goal)},canManage&&{label:'Delete template',danger:true,onClick:()=>onDelete(goal)}]}/>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default GoalTable;
