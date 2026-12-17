import { Eye, Pencil, Archive, RotateCcw, Trash2 } from "lucide-react";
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
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3.5">Title</th>
              <th className="px-4 py-3.5">Type</th>
              <th className="px-4 py-3.5">KPI</th>
              <th className="px-4 py-3.5">Target</th>
              <th className="px-4 py-3.5">Category</th>
              {canManage && <th className="px-4 py-3.5">Status</th>}
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {goals.map((goal) => {
              const goalId = goal.id || goal._id;
              const isArchived = goal.status === "archived";

              return (
                <tr key={goalId} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3.5 font-medium text-slate-900">
                    <div className="max-w-xs truncate" title={goal.title}>
                      {goal.title}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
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

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {goal.kpi}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {goal.target}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {goal.category || "—"}
                  </td>

                  {canManage && (
                    <td className="px-4 py-3.5 whitespace-nowrap">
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

                  <td className="px-4 py-3.5 whitespace-nowrap text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onView(goal)}
                        title="View Details"
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>

                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(goal)}
                            disabled={isArchived}
                            title={
                              isArchived
                                ? "Reactivate template before editing"
                                : "Edit Template"
                            }
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleStatus(goal)}
                            title={
                              isArchived
                                ? "Reactivate Template"
                                : "Archive Template"
                            }
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isArchived
                                ? "text-emerald-600 hover:bg-emerald-50"
                                : "text-amber-600 hover:bg-amber-50"
                            }`}
                          >
                            {isArchived ? (
                              <RotateCcw className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(goal)}
                            title="Delete Goal Template"
                            aria-label={`Delete ${goal.title}`}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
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
