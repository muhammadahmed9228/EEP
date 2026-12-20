# EEP Attendance v2 integration

EEP implementation is on `feature/employee-identity-management` alongside the earlier uncommitted identity work. `EEP_ATTENDANCE_V2_ENABLED` defaults false. With the flag off, company v1 reads remain available for legacy employees. Already-mapped employees require v2 reads because v1 cannot return complete history after email replacement. Production flags, data, Asana and the separate Attendance source were untouched.

## Implemented contract

EEP derives `employeeRef` from lowercase `String(User._id)`. The associated Attendance `employeeId` is stored in `User.attendanceEmployeeId`. Company and Gmail addresses pass the Attendance canonicalization rule. Gmail dots and plus suffixes disappear before review and submission. Company local parts retain them. Current and retired addresses are never moved between employees.

| Upstream endpoint | EEP use |
| --- | --- |
| `GET /api/v2/integration/attendance/capabilities` | Validates version 2 and personal/replacement flags using read key |
| `GET /api/v1/integration/employees/` | Fully paginated authoritative identity directory using management key |
| `POST /api/v1/integration/employees/identity-v2` | Strict reviewed per-employee operation; supports map, authorize, renew, activate, deactivate, revoke, replace-start and replace-confirm |
| `GET /api/v2/integration/attendance/{today,daily,history,monthly,summary}` | Uses employeeRef, validates both returned permanent IDs, retains historical row emails |
| `POST /api/auth/identity-proof/request-otp` | Authenticated EEP employee proxies a request for their associated Attendance ID, without an integration header |
| `POST /api/auth/identity-proof/verify-otp` | Same employee submits six-digit proof; EEP returns only a verified/message projection |

EEP exposes HR/CEO operations at `POST /api/v1/attendance-access/v2/operations`. The existing roster switches to the v2 directory when enabled. Existing history and retry endpoints retain durable operation recovery. Own identity/proof routes are `GET /api/v1/attendance-identity/me` and `POST /api/v1/attendance-identity/me/proof`. Browser input cannot select another employee for mailbox proof. Management keys, OTP payloads and precise coordinates are never returned to admin UI.

## Persistence and lifecycle

Operations store `contract=2`, the exact upstream request, authenticated actor, reviewed version and request ID before sending. The existing operation model adds map, authorize and replacement actions. A completed remote response must identify the same employeeRef and advance the reviewed version by one before the association and completed outcome commit locally. An uncertain timeout keeps the exact request for retry. Concurrent completion checks the operation state inside the local transaction. A remote transaction and an EEP transaction remain independent.

Local deactivation stores a v2 lifecycle task even when association is still being applied by an earlier manual operation. Lifecycle recovery waits for unresolved manual requests, resolves the current permanent ID and version, persists a payload once and retries it unchanged. Reactivation never calls authorize or activate. Asana changes do not touch Attendance mappings. Approval is displayed from fresh upstream status.

## Reporting

When Attendance advertises `bulkReporting`, company reports and manager dashboard statistics use `GET /reports/daily` or `GET /reports/history`. Employee history and monthly summaries use the employee-restricted `POST /reports/bulk`. EEP derives individual summary totals from those same verified records, including work-location counts absent from the upstream company summary. Filters, sort, pagination and CSV consume the complete authorized result. When the capability is absent, EEP retains the bounded scoped reads. A failed bulk page never triggers fallback or becomes No Record.

EEP validates scope, both permanent IDs, page totals and row uniqueness, restarts once on inconsistent pages, and reduces page size on HTTP 413. Company rows without a reviewed EEP match are excluded from named records. The 42-employee fixture needs one cold report page plus one capabilities request. Repeat reads reuse the 20-second cache. The transport keeps its two-slot and 110-read/minute bounds.

## Required configuration and migrations

Keep EEP `EEP_ATTENDANCE_V2_ENABLED=false` during deployment. Existing `ATTENDANCE_API_KEY` and `ATTENDANCE_MANAGEMENT_API_KEY` remain separate. Existing management URL selects the production origin or the exact localhost:5001 development origin. No browser keys are added.

Run `node backend/scripts/attendance-v2-index.cjs dry-run` using a securely provisioned `EEP_IDENTITY_MIGRATION_URI`. Review conflicts and invalid IDs. Set `EEP_IDENTITY_MIGRATION_CONFIRM=reviewed` only for approved apply, then run `node backend/scripts/attendance-v2-index.cjs apply`. It adds the partial unique `attendanceEmployeeId` index and changes no employee documents. Retain the earlier Attendance-email index. EEP refuses manual v2 changes until the mapping index exists.

First migrate an isolated Attendance staging database using its documented identity-v2 migration with writers stopped and reviewed backups. Enable upstream management, v2, Gmail and replacement capabilities in staging only. Deploy EEP with flags off, apply the EEP index in staging, then enable EEP v2. Review existing associations, authorize synthetic addresses and test real staging mailbox delivery before coordinated production approval. `GOOGLE_SHEETS_ENABLED` stays false.

Rollback disables new actions first and retains compatible stable readers, permanent reservations, indexes and durable request logs. Turning v2 off after replacements cannot restore correct complete history through email reads. Retain a compatible reader and resolve outstanding tasks before any older binary rollback. No release or production migration was performed.

## External contract limits and staging blockers

HR and CEO refresh the management-protected verification state by permanent identity. New confirmations require a fresh `canConfirm`, the same mailbox and reviewed version. Attendance checks those conditions again in its write transaction. Previously persisted operations still retry their exact payload.

The proof proxy supplies the management key server-side once it has checked employee ownership. Employees see separate send and verify retry delays. Attendance's distributed budgets apply alongside its shared network limits. Report pages are live queries, so use a quiet window for consequential exports and measure quota consumption in staging.

Loopback tests use the actual Attendance app and mock email delivery. Staging sign-off still requires authorized real delivery, deployed load checks, proof expiry, failover and replacement race cases from the Attendance runbook.
