# Deployment and rollback

Work is on `feature/employee-identity-management`. The release uses `EMPLOYEE_IDENTITY_ENABLED=false` by default. Current Render settings, credentials and Netlify environment keys are reused. Enable the identity flag only on the backend after staging validation and the reviewed Attendance uniqueness migration. The existing `ASANA_WORKSPACE_GID` still selects the company workspace. `ASANA_SYNC_EMAIL_DOMAIN` no longer filters the People preview.

1. Review the diff, run backend tests with the isolated replica and run frontend lint and production build. Sign off the release separately before a commit or deployment.
2. Deploy to a staging replica first. Review the collision dry run, apply the index, validate existing company accounts and test a synthetic employee, Asana guest, CEO and restricted employee. Confirm authority and review errors with the test integration.
3. On an approved release, take a backup and apply the migration in the reviewed maintenance window. Release both app layers with the flag off, then enable it on Render after validation. Netlify needs its existing build settings. The separate Attendance service needs no settings change for v1 compatibility.
4. To pause rollout, turn off the flag on all backend instances. Keep the identity-aware backend and index so already-applied access restrictions and reviewed bindings remain enforced. Existing employees retain their current account data.
5. A rollback to the pre-identity binary is unsafe after reviewed writes because that binary ignores `eepAccessApproved` and can overwrite login and Attendance fields through the old sync path. Prefer the flag rollback. A full binary rollback requires an audited containment and account-reconciliation plan before serving traffic. Preserve goal, audit and Attendance history.

Staging sign-off includes a real personal Gmail Google sign-in with the existing OAuth application. Its availability to external Gmail accounts was not verified by synthetic browser tests. Production personal Attendance authorization needs the separate v2 implementation.

No production records were changed, no migration was run on production, and no commit, push, deployment or separate Attendance change was made by this task.
