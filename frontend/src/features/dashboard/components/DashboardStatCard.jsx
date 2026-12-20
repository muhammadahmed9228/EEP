import DataFreshness from "../../../shared/components/DataFreshness";
import { AlertCircle } from "lucide-react";

const DashboardStatCard = ({
  title,
  data,
  value,
  subtitle,
  icon: Icon,
  accentClass = "bg-slate-100 text-slate-800",
  loading = false,
  error = null,
}) => {
  return (
    <div className="bg-white border border-slate-200 min-w-0 rounded-xl p-2.5 transition-colors flex flex-col justify-between gap-2 sm:p-4">
      <div className="flex items-start justify-between gap-1.5 sm:gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </span>
        {Icon && (
          <span className={`p-1.5 sm:p-2.5 rounded-lg shrink-0 ${accentClass}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      {loading && !data ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-7 w-24 max-w-full bg-slate-200 rounded" />
          <div className="h-3.5 w-36 max-w-full bg-slate-100 rounded" />
        </div>
      ) : error && !data ? (
        <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <span className="break-words">{error}</span>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-500 break-words">{subtitle}</p>
          )}
        </div>
      )}
      <DataFreshness data={data} loading={loading} error={error} />
    </div>
  );
};

export default DashboardStatCard;
