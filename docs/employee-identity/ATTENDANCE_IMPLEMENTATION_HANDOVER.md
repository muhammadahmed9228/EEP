# Attendance backend and extension handover

1. Review the proposed v2 contract and separately audit the Attendance models and extension. The separate project was outside this implementation phase.
2. Add immutable Attendance identities and an idempotent staging migration. Resolve duplicate addresses through HR review; retain pre-existing rows and timestamps. Keep v1 read/management contracts functioning while verifying legacy ownership.
3. Implement approved-address lookup before OTP send. Remove domain-only admission only when an active, explicitly approved binding exists. Keep OTP expiry, replay prevention, per-address/IP throttling and Resend credentials server-side.
4. Bind successful verification and future sessions to the stable Attendance identity. Email changes require a new proof and reviewed change with expected version. Revoke old access or sessions using authoritative binding state. Keep office rules, geofence and working-time calculations separate from identity.
5. Update the Chrome extension to accept valid email input, show pending/verified/disabled/revoked UI states, and let the server decide approval. Avoid storing service keys or rendering OTPs or private email details in diagnostics. Keep existing check-in/out behavior.
6. Verify compatibility in an isolated Attendance environment using synthetic staff. Cover company and personal onboarding, old history, a changed account, duplicate identities, version conflict, uncertain retries and concurrent operations. Validate cross-system history before publishing a v2 capability flag.
7. Add EEP v2 client support after validation. Roll out v1 and v2 side by side and retain a rollback path that keeps history IDs intact. [Proposed contract](ATTENDANCE_INTEGRATION_CONTRACT.md)
