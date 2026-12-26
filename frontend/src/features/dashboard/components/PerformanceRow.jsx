import { Link } from "react-router-dom";
import DataFreshness from "../../../shared/components/DataFreshness";
import { ProgressBar, Skeleton } from "../../../shared/components/DesignSystem";

// Every percentage shares one 0-100 track, so the rows can be compared by eye.
// `lead` puts the row on navy, for the one figure the page is about.
export default function PerformanceRow({ title, note, value, percent, source, to, linkLabel, onOpen, lead = false }) {
  const { data, loading, error } = source;
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 px-[18px] ${lead ? "ui-ink !rounded-none py-6 !shadow-none" : "py-4"} sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_96px]`}>
      <div className="min-w-0">
        <span className="cell-title">{title}</span>
        {error && !data ? (
          <p className="text-xs text-red-700">{error}</p>
        ) : (
          <p className="text-xs text-slate-500">
            {loading && !data ? "Loading" : note}
            {" · "}
            <Link to={to} onClick={onOpen} className={`font-medium underline underline-offset-2 ${lead ? "text-white decoration-white/40 hover:decoration-brand" : "text-slate-600 decoration-slate-300 hover:text-slate-900"}`}>{linkLabel}</Link>
          </p>
        )}
        <DataFreshness quiet data={data} loading={loading} error={error} />
      </div>
      <div className="order-last col-span-2 sm:order-none sm:col-span-1">
        {percent !== undefined && <ProgressBar label={title} value={percent} />}
      </div>
      {loading && !data ? (
        <Skeleton className="ml-auto h-5 w-12" />
      ) : (
        <p className={`text-right font-semibold tracking-tight tabular-nums ${lead ? "text-[32px] leading-none" : "text-[22px]"} ${value == null ? "text-slate-400" : lead ? "text-brand" : ""}`}>{value ?? "—"}</p>
      )}
    </div>
  );
}
