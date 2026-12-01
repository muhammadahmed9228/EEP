import { Edit2, FileEdit } from "lucide-react";

const LATE_STATUS_STYLES = {
  on_time: "bg-emerald-50 text-emerald-700 border-emerald-200",
  late: "bg-amber-50 text-amber-800 border-amber-200",
  unknown: "bg-slate-100 text-slate-700 border-slate-200",
};

const formatTime = (isoString) => {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return String(isoString);
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const formatLateStatus = (status) => {
  if (!status) return "Unknown";
  if (status === "on_time") return "On Time";
  if (status === "late") return "Late";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

const formatSource = (source) => {
  if (!source) return "—";
  return String(source)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const AttendanceTable = ({
  records = [],
  canManage = false,
  canRequestCorrection = false,
  onEditRecord,
  onRequestCorrection,
}) => {
  if (!records.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-900">
          No attendance records found for this month
        </p>
        <p className="text-xs text-slate-500">
          Only recorded attendance entries are displayed; unrecorded dates are
          not treated as absences.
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
              <th className="px-4 py-3.5">Date</th>
              <th className="px-4 py-3.5">Check-In</th>
              <th className="px-4 py-3.5">Check-Out</th>
              <th className="px-4 py-3.5">Hours Worked</th>
              <th className="px-4 py-3.5">Late Status</th>
              <th className="px-4 py-3.5">Source</th>
              {(canManage || canRequestCorrection) && (
                <th className="px-4 py-3.5 text-right">Actions</th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {records.map((record) => {
              const statusKey = (record.lateStatus || "unknown").toLowerCase();
              const badgeClass =
                LATE_STATUS_STYLES[statusKey] || LATE_STATUS_STYLES.unknown;
              const isIncomplete = !record.checkIn || !record.checkOut;

              return (
                <tr
                  key={record.id || record._id}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                    {record.date}
                    {isIncomplete && (
                      <span className="ml-2 inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-red-50 text-red-700 border border-red-200">
                        Incomplete
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {formatTime(record.checkIn)}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {formatTime(record.checkOut)}
                  </td>

                  <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                    {typeof record.hoursWorked === "number"
                      ? `${record.hoursWorked} hrs`
                      : "—"}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${badgeClass}`}
                    >
                      {formatLateStatus(record.lateStatus)}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                    {formatSource(record.source)}
                  </td>

                  {(canManage || canRequestCorrection) && (
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => onEditRecord(record)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      ) : canRequestCorrection ? (
                        <button
                          type="button"
                          onClick={() => onRequestCorrection(record)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                          Request Correction
                        </button>
                      ) : null}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AttendanceTable;