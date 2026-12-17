# Attendance API documentation

All EEP endpoints require the existing authenticated session cookie. Admin means either `admin` or `superadmin`; employee self endpoints derive the email from `req.user`. Successful JSON responses use `{success:true,data:...}`.

- `GET /api/v1/attendance/me?month=YYYY-MM`: own monthly records, summary and today.
- `GET /api/v1/attendance/employees/:employeeId?month=YYYY-MM`: admin; EEP MongoDB User ID; includes inactive users.
- `GET /api/v1/attendance/daily?date=YYYY-MM-DD`: admin; paginated roster rows, filtered summary, unmatched external count and retrieval timestamp. Date defaults to today in Asia/Karachi.
- `GET /api/v1/attendance/overview`: admin; same daily response, suitable for dashboard use.
- `GET /api/v1/attendance/reports?from=YYYY-MM-DD&to=YYYY-MM-DD`: admin; historical daily roster rows, up to 31 days.
- `GET /api/v1/attendance/reports/export?from=...&to=...`: admin; CSV for the same filtered report, with formula-injection escaping.

Daily and reports accept `search`, `department`, `status=active|inactive|all`, `attendanceStatus=Checked In|Checked Out|No Record`, `workStatus=On-site|Work-from-home`, `page` and `limit` (1-100). Reports additionally accept `employeeId`. Status defaults to active. Counts apply to the selected filters. Invalid company emails are separate from no-record rows. The `unknownExternalRecords` count is relative to the entire EEP directory, not only the selected roster.

Individual data: `{employee,month,records,summary,today,retrievedAt}`. Daily data: `{date,records:[{employee,date,record,identityStatus}],summary,unknownExternalRecords,pagination,retrievedAt}`. Date values and fields are validated. `identityStatus` is `matched`, `no_record`, or `invalid_email`. CSV cells are quoted and potential spreadsheet formulas are prefixed with an apostrophe.

## Observed production response contract (15 December 2026)

Authorized read-only calls to all five endpoints returned HTTP 200. The observed envelopes are:

- Today: { success, date, timezone, data: [record], pagination: { page, limit, total, totalPages } }.
- Daily: { success, date, timezone, data: [record], pagination: { page, limit, total, totalPages } }.
- History: { success, email, from, to, timezone, data: [record], pagination: { page, limit, total, totalPages } }.
- Monthly: { success, email, month, timezone, data: [record] }.
- Summary: { success, email, month, timezone, summary: { presentDays, completedDays, incompleteDays, onSiteDays, workFromHomeDays, lateDays, earlyCheckoutDays, totalWorkingMinutes, totalWorkingHours } }.

In the sampled completed records, recordId, email, date, checkInTime, checkOutTime, attendanceStatus, workStatus, wifi, isLate, offTime and updatedAt were strings; totalWorkingMinutes was numeric. Check-in and checkout were 24-hour wall-clock strings in Asia/Karachi; updatedAt was an ISO timestamp. Sampled status values were Checked Out, On-site and Work-from-home, and Yes/No flags. All nine summary fields were numeric. Null values and Checked In records were not observed, so their production representation remains unverified. The adapter accepts nulls for optional record fields and fails safely on malformed records. No coordinates are returned by EEP.

History pagination was checked across four one-record pages. The live daily sample had only one record, so multi-page daily behavior was not observed; mocked multi-page aggregation passes. Monthly returned four records for one observed matching user and an empty array for each of the three supplied identities in the current month. The adapter verified identity ownership and consumed the top-level summary successfully.

External endpoints `/today`, `/daily`, `/history`, `/monthly` and `/summary` are allowed by the client. The current report implementation aggregates `/daily` by date; individual history uses `/monthly`. Confirm null/incomplete records, multi-page daily behavior, historical policy and operational limits before production.

Upstream authentication or service failures become safe 502/503/504 responses, without raw upstream details or the key. A 422 indicates a non-company employee identity. Validation failures return 400. Retired write routes are not registered.
## Attendance redesign notes

The daily roster sorts the complete server-side filtered result before pagination. Supported sort fields are `name`, `checkIn`, `checkOut`, `duration` and `attendanceStatus`; `order` is `asc` or `desc`, and `recordsFirst` is `true` or `false`. The default keeps recorded employees first. Summary counts reflect the selected roster and filters, not necessarily the entire company. Report export uses the last successfully generated report filters.

Non-company EEP emails are presented as Attendance Not Linked. No attendanceEmail field or migration has been added: there is not enough verified identity information to associate a different address safely. Any future mapping requires an explicit HR-managed, unique identity and a separate security and migration design; no name matching should be used.
