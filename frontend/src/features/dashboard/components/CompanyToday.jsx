import { Link } from "react-router-dom";
import DataFreshness from "../../../shared/components/DataFreshness";
import { Notice, Skeleton } from "../../../shared/components/DesignSystem";

function Figure({ label, value, note, color, loading }) {
  return (
    <div className="min-w-0">
      <p className="metric-label flex items-center gap-2">{color && <i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: color }} />}{label}</p>
      {loading ? <Skeleton className="my-2 h-7 w-12" /> : <p className="metric-value !text-[30px]" data-empty={value == null}>{value ?? "—"}</p>}
      <p className="metric-note">{note}</p>
    </div>
  );
}

const colors = { in: "var(--brand)", out: "#8ea3b8", none: "#4b5967" };

export default function CompanyToday({ attendance }) {
  const { data, loading, error } = attendance;
  const summary = data?.summary;
  const pending = loading && !data;
  if (error && !data) return <section><h2 className="ui-section-title mb-2">Today across the company</h2><Notice tone="danger">Attendance could not load. {error}</Notice></section>;

  // Recorded people have either checked out or not; the rest have no record yet.
  const checkedOut = summary && (summary.checkedOut ?? Math.max(0, (summary.recorded ?? 0) - (summary.checkedIn ?? 0)));
  const parts = summary ? [["Checked in", summary.checkedIn, colors.in], ["Checked out", checkedOut, colors.out], ["No record", summary.noRecord, colors.none]].filter(([, count]) => count > 0) : [];
  return (
    <section className="ui-ink px-[18px] py-5 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="ui-section-title">Today across the company</h2>
          <p className="ink-muted mt-0.5 text-xs">{summary ? `${summary.recorded} of ${summary.totalEmployees ?? "all"} active people have a record` : "Checking attendance"}</p>
        </div>
        <Link className="ui-link" to="/attendance">Open attendance</Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        <Figure loading={pending} label="Checked in" color={colors.in} value={summary?.checkedIn} note="No check-out yet" />
        <Figure loading={pending} label="Checked out" color={colors.out} value={checkedOut} note="Day completed" />
        <Figure loading={pending} label="No record" color={colors.none} value={summary?.noRecord} note="Not counted as absent" />
        <Figure loading={pending} label="Late arrivals" value={summary?.late} note="As marked in Attendance" />
      </div>
      <div className="ui-stack mt-5" role="img" aria-label={parts.map(([label, count]) => `${label} ${count}`).join(", ") || "No attendance data"}>
        {parts.map(([label, count, color]) => <span key={label} title={`${label}: ${count}`} style={{ flex: `${count} 1 0`, background: color }} />)}
      </div>
      <DataFreshness quiet data={data} loading={loading} error={error} />
    </section>
  );
}
