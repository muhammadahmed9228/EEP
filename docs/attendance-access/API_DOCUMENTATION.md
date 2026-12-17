# EEP attendance access API

All routes are under `/api/v1/attendance-access`, require the existing EEP session and `admin` or `superadmin`, and send `Cache-Control: no-store`.

- `GET /`: returns `{success:true,data:{rows,retrievedAt}}`. Each row has EEP `employee`, external `attendance`, normalized `status`, `eligible`, and open `pending` operations. Upstream unavailability returns an error, never fabricated authorization states.
- `GET /history?page=1&limit=20&employeeId=<EEP ObjectId>`: local durable operation history and pagination; employeeId is optional.
- `GET /external-audit?page=1&limit=20&employeeId=<EEP ObjectId>`: upstream audit, optionally resolved from an EEP employee. Reported actor is unverified by Attendance.
- `POST /operations`: `{employeeId,action,expectedVersion,reason,requestId}` where action is `approve|renew|activate|deactivate|revoke`; email and actor are derived server-side. Returns the durable operation and its confirmed or unresolved state.
- `POST /bulk`: `{items:[{employeeId,expectedVersion}],reason,requestId}`, maximum 20. Returns per-employee operation or error; EEP sends sequential individual upstream approve requests with derived stable IDs. Retrying must use the exact same request ID, ordering, versions and reason.
- `POST /operations/:id/retry`: replays the persisted request exactly or resumes a pending lifecycle operation. No newer version is substituted.

Upstream: `GET /status`, `POST /status/bulk {emails}`, `POST /approve {email,expectedVersion,requestId,reason,actor,renewRevoked?}`, `PATCH /status {email,action,expectedVersion,requestId,reason,actor}`, `GET /audit` under `/api/v1/integration/employees`, authenticated with the separate `x-management-api-key`. The upstream bulk approval contract is documented in the separate Attendance project; EEP does not currently call it.

Operation states include `pending`, `uncertain`, `completed`, `conflict`, `failed`, and `review`. Completed only reflects confirmed results; uncertain calls require identical replay. `review` needs manual investigation. Status APIs are read-only despite the upstream bulk-status POST.
