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
    <div className="bg-white border border-slate-200 rounded-xl p-4 transition-colors flex flex-col justify-between gap-2">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </span>
        {Icon && (
          <span className={`p-2.5 rounded-lg shrink-0 ${accentClass}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      {loading && !data ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-7 w-24 bg-slate-200 rounded" />
          <div className="h-3.5 w-36 bg-slate-100 rounded" />
        </div>
      ) : error && !data ? (
        <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <span className="line-clamp-2">{error}</span>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-500 line-clamp-2">{subtitle}</p>
          )}
        </div>
      )}
      <DataFreshness data={data} loading={loading} error={error} />
    </div>
  );
};

export default DashboardStatCard;
