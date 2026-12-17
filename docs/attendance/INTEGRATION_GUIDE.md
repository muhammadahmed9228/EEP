# Attendance integration guide

EEP reads the separate 9Xero Attendance service through its Express backend. EEP sessions and roles are checked before a backend-only API key is used. Attendance records remain in the external system; EEP does not write, import, or fall back to its legacy attendance collections. No external check-in/out capability is exposed.

`backend/src/integrations/attendance/attendance.client.js` owns the fixed upstream URL, allowlisted endpoint calls, validation, pagination, timeout and sanitized failures. `backend/src/modules/attendance/` resolves EEP identities and produces read-only responses and CSV. `frontend/src/features/attendance/` contains the employee and company views; the existing dashboard retrieves attendance independently of goals, Asana and WES.

Employees are matched by normalized EEP `User.email` ending in `@9xero.com`; an invalid domain produces an explicit error or roster state. HR/CEO select EEP user ObjectIds; inactive users remain available for historical queries. Daily results combine the EEP directory with every upstream page, showing no record separately from an invalid identity. External records without a directory match are counted without revealing their email. A no-record result is not proof of absence or of a matched approved account.

Asana synchronization can modify EEP email and reactivate users. This integration does not alter that behavior. Reconcile approved attendance identities, address changes and deactivation policies before launch.

Legacy local Attendance and AttendanceCorrection models, records and audit logs remain intact. Their create, edit and correction routes are removed from the active router; no automatic migration is performed. An administrator must inspect and decide how to handle any pending legacy corrections through an approved operational process. Their count was not inspected.

The external response contract was checked with authorized production read-only requests on 15 December 2026; null/incomplete records and multi-page daily results remain unverified. See API_DOCUMENTATION.md. Unknown envelopes, missing summary fields, inconsistent pages and malformed records produce an error rather than fabricated totals. No caching is used; retrieval timestamps identify successful requests. Historical reports are limited to 31 days and 50,000 resulting rows; upstream pages are limited to 50 of 100 records, with a 120-second shared request deadline and at most six in-flight upstream calls per process. Larger or busy reports fail explicitly and must be narrowed or retried.
