# HR user guide

Open Employees → Attendance Access. Refresh the roster and inspect EEP status, attendance status and OTP verification separately. An approved account awaiting OTP verification is authorized but has not completed verification. Filter and paginate the directory as needed.

To authorize: select eligible employees or use Authorize Eligible Employees for all eligible employees. Review names, email addresses, exclusions and counts, enter a reason and confirm. EEP submits batches of up to 20 in order and shows per-person results. Inactive EEP users, invalid identities, pending operations, revoked attendance accounts and disabled attendance accounts are not eligible for ordinary bulk authorization.

Individual actions require confirmation and a reason. Renewing a revoked approval does not activate it: refresh and explicitly activate the approved inactive account as a second decision. Employees need a new OTP after activation. Historical attendance remains intact.

If an operation is pending or uncertain, open Access history and use Retry same request; do not start a new decision until the earlier result is reconciled. A version conflict requires refresh and a new human review. If a portal account is deactivated and attendance synchronization fails, the EEP account remains inactive and a pending operation appears in history. Review and retry it. An invalid identity or flagged Asana email change requires administrator investigation; there is currently no in-product reconciliation tool.
