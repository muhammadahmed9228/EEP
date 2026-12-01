import { CheckCircle2, XCircle, Clock } from "lucide-react";
import Pagination from "../../../shared/components/Pagination";
import Loader from "../../../shared/components/Loader";

const CORRECTION_STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

const formatDateTime = (isoString) => {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return String(isoString);
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const CorrectionList = ({
  corrections = [],
  pagination = { page: 1, limit: 10, total: 0, totalPages: 1 },
  statusFilter = "",
  onStatusFilterChange,
  onPageChange,
  canReview = false,
  onReviewCorrection,
  loading = false,
  error = null,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {/* Header & Filter */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Attendance Correction Requests
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {canReview
              ? "Review employee time correction submissions and update attendance records."
              : "Track your submitted attendance correction requests and review decisions."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="correction-status-filter"
            className="text-xs font-medium text-slate-700"
          >
            Status:
          </label>
          <select
            id="correction-status-filter"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="p-10">
          <Loader label="Loading correction requests..." />
        </div>
      ) : error ? (
        <div className="p-6 text-sm text-red-700 bg-red-50/60">{error}</div>
      ) : !corrections.length ? (
        <div className="p-10 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            No correction requests found
          </p>
          <p className="text-xs text-slate-500">
            {statusFilter
              ? `There are no ${statusFilter} correction requests.`
              : "Submitted attendance correction requests will appear here."}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  {canReview && <th className="px-4 py-3">Employee</th>}
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Proposed Time</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Review Comment</th>
                  {canReview && (
                    <th className="px-4 py-3 text-right">Action</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 bg-white">
                {corrections.map((item) => {
                  const id = item.id || item._id;
                  const statusKey = (item.status || "pending").toLowerCase();
                  const badgeClass =
                    CORRECTION_STATUS_STYLES[statusKey] ||
                    CORRECTION_STATUS_STYLES.pending;
                  const empName =
                    typeof item.employee === "object"
                      ? item.employee?.name || item.employee?.email
                      : item.employeeName || "Employee";

                  return (
                    <tr
                      key={id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      {canReview && (
                        <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                          {empName}
                        </td>
                      )}

                      <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                        {item.date || "—"}
                      </td>

                      <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap text-xs">
                        <div>
                          In:{" "}
                          <strong className="text-slate-800">
                            {formatDateTime(item.proposedCheckIn)}
                          </strong>
                        </div>
                        <div>
                          Out:{" "}
                          <strong className="text-slate-800">
                            {formatDateTime(item.proposedCheckOut)}
                          </strong>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-slate-700 max-w-xs">
                        <p className="line-clamp-2 text-xs">{item.reason}</p>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize ${badgeClass}`}
                        >
                          {statusKey === "approved" && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {statusKey === "rejected" && (
                            <XCircle className="h-3 w-3" />
                          )}
                          {statusKey === "pending" && (
                            <Clock className="h-3 w-3" />
                          )}
                          {statusKey}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs">
                        {item.reviewComment ? (
                          <div>
                            <p className="line-clamp-2">{item.reviewComment}</p>
                            {item.reviewedAt && (
                              <span className="text-[11px] text-slate-400">
                                {new Date(item.reviewedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {canReview && (
                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          {statusKey === "pending" ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onReviewCorrection(item, "approved")
                                }
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onReviewCorrection(item, "rejected")
                                }
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Reviewed
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50">
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={onPageChange}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default CorrectionList;