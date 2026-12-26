import { Metric, ProgressBar, Skeleton } from '../../../shared/components/DesignSystem';

export default function AttendanceSummaryCards({ summary, unmatched = 0, loading = false }) {
  const breakdown = summary && [
    `${summary.onSite} on-site`,
    `${summary.workFromHome} work from home`,
    `${summary.earlyCheckout} early checkout`,
  ].join(', ');
  const coverage = summary?.totalEmployees ? Math.round((summary.recorded / summary.totalEmployees) * 100) : 0;
  return (
    <div className="space-y-2.5">
      <div className="lead-strip">
        <div className="ui-ink">
          <p className="metric-label">Recorded</p>
          {loading ? <Skeleton className="my-2 h-8 w-24" /> : <p className="lead-value">{summary?.recorded ?? '—'} <small>of {summary?.totalEmployees ?? '—'} in this view</small></p>}
          <div className="mt-3"><ProgressBar label="Share of this view with a record" value={coverage} /></div>
        </div>
        <div className="metric-strip">
          <Metric loading={loading} label="Checked in" value={summary?.checkedIn} note="No check-out yet" />
          <Metric loading={loading} label="Checked out" value={summary?.checkedOut} note="Day completed" />
          <Metric loading={loading} label="Late arrivals" value={summary?.late} note="As marked in Attendance" />
          <Metric loading={loading} label="No record" value={summary?.noRecord} note="Not counted as absent" />
        </div>
      </div>
      {summary && (
        <p className="text-[12.5px] text-slate-600 tabular-nums">
          {breakdown}.
          {summary.invalidIdentity > 0 && <span className="font-medium text-amber-800"> {summary.invalidIdentity} {summary.invalidIdentity === 1 ? 'person needs' : 'people need'} an Attendance identity review.</span>}
          {unmatched > 0 && <span className="font-medium text-amber-800"> {unmatched} external {unmatched === 1 ? 'record is' : 'records are'} not matched to an EEP account.</span>}
        </p>
      )}
    </div>
  );
}
