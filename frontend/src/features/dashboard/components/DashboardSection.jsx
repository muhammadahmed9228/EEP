import { Link } from "react-router-dom";
import { ArrowRight, AlertCircle } from "lucide-react";

const DashboardSection = ({
  title,
  description,
  actionLabel,
  actionTo,
  loading = false,
  error = null,
  isEmpty = false,
  emptyMessage = "No data available for the selected reporting month.",
  children,
}) => {
  return (
    <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200 flex items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          {description && (
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          )}
        </div>

        {actionTo && actionLabel && (
          <Link
            to={actionTo}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 rounded-lg transition-colors shrink-0"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      <div className="p-5 flex-1">
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 w-2/3 bg-slate-200 rounded" />
            <div className="h-4 w-full bg-slate-100 rounded" />
            <div className="h-4 w-4/5 bg-slate-100 rounded" />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50/70 p-4 flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : isEmpty ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            {emptyMessage}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
};

export default DashboardSection;