# HR reconciliation

Open People → Attendance Access after EEP and Attendance v2 are enabled in staging. Search the EEP roster and open Review. For an existing Attendance account choose map, select its email and permanent ID, enter why ownership is confirmed, and review the version before confirming. An exact email is only a suggestion. Historical Attendance ownership must be reviewed by HR and is never inferred from names.

For a new person with no Attendance account, choose authorize with their canonical company/Gmail email after reviewing the employee. Existing remote owners must be mapped first. New authorization explicitly creates the association upstream. Approval remains Verification Pending until the employee completes normal Attendance login OTP.

Use the checkboxes to select mapped eligible employees for bulk approval. Enter a reason and review the employee references, emails, types and versions. The UI limits batches to 20 distinct persisted requests. Revoked accounts require explicit renew and then activate when inactive. Inactive EEP accounts and unresolved requests are excluded. Check per-item outcomes and operation history. Uncertain requests retain their original IDs and payloads.

For replacement choose replace-start, enter the proposed canonical address and review its permanent-reservation consequences. The employee opens their EEP Attendance page to request and enter the replacement code. HR must never collect it. After verification, HR refreshes and chooses replace-confirm with the current version. Attendance refuses stale, expired or unverified proof. Successful replacement keeps the permanent Attendance ID and history and requires fresh normal Attendance login.
