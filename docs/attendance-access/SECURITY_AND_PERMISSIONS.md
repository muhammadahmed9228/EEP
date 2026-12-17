# Security and permissions

Only authenticated `admin` and `superadmin` users can reach the EEP management router. Browser input cannot supply the upstream email or actor for a mutation; EEP derives both from its database and session. Employee records are eligible for approval only when active, uniquely identified by an unchanged official @9xero.com address, and allowed by the reviewed external state. Revoked accounts need explicit renewal; activation is separate. Pending or uncertain operations block new manual decisions for that user.

The management and attendance read keys are separate backend-only secrets. The management client permits only a fixed HTTPS base URL, fixed paths, no redirects and bounded timeout. No OTPs, JWTs, coordinates or secrets are returned. Request reasons and actor identity are persisted; operators must not enter secrets in reasons.

Asana can change email or reactivate EEP accounts. Email changes are flagged for attendance review, and a previously bound identity is retained. No Asana sync grants or restores attendance access. Pre-existing untracked email changes and direct database changes require separate reconciliation. Access records and audit information are sensitive and require an operational retention policy.

The operation history is an EEP-owned record of the authenticated operator and outcomes; the upstream actor field is only an assertion. Retry attempts record their operator. Existing EEP audit history and historical attendance data remain intact.

The existing attendance read paths also refuse self/employee lookups when the EEP identity is flagged or differs from its bound attendance email. Company reports treat those identities as unlinked rather than matching a potentially different person's attendance. This prevents a later Asana email change from silently redirecting attendance reads. Pre-existing changes made before identity binding still require initial reconciliation.
