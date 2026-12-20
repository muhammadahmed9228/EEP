# Attendance v2 deployment

1. Use separate replica-set databases and synthetic users. Start both apps with identity flags off. Follow the Attendance `docs/attendance-v2/STAGING_RUNBOOK.md` for the reviewed migration. Verify the `identity-v2` marker, employee/date uniqueness, `report_date_employee`, permanent employeeRef uniqueness and proof-budget TTL indexes.
2. Apply the EEP Attendance-email index and `unique_attendance_employee_id` using the reviewed EEP migration commands. Keep production flags disabled. The EEP management client accepts the exact `http://localhost:5001/api/v1/integration/employees` endpoint in development for an isolated staging run. A separately hosted staging URL needs an explicit allowlist decision before use.
3. Configure EEP `ATTENDANCE_MANAGEMENT_ENABLED=true`, `ATTENDANCE_MANAGEMENT_API_BASE_URL`, and distinct backend-only `ATTENDANCE_API_KEY` and `ATTENDANCE_MANAGEMENT_API_KEY`. Enable upstream read integration, employee management and identity v2 in staging. Enable upstream Gmail and replacement only for the authorized exercise and leave Sheets off. Verify `bulkReporting` and `verificationStatus` capabilities, then enable `EEP_ATTENDANCE_V2_ENABLED=true` in EEP staging.
4. Verify complete multi-page daily, range and CSV reports, and compare employee summaries against authorized staging records. Measure 25/50/100 employees, including cold requests and concurrent writes. Verify pending, expired, verified and cancelled states, authenticated employee cooldowns and durable retry after restart. Obtain authorization before real staging OTP delivery.

Rollback retains v2-capable stable readers, reservations, indexes and operation collections once v2 identities have been used. Resolve uncertain actions using their original request IDs and payloads. [Contract and operational limits](../employee-identity/ATTENDANCE_V2_INTEGRATION.md)

## Controlled production release

**Start with the new features disabled.** Production enablement requires staging sign-off against a protected restore, including real authorized company and Gmail OTP delivery, existing Google and password login, Asana preview/link parity, goals, WES, historical reports and exports, and recovery after an uncertain operation. Use read-only accounts for preflight and write credentials only during the approved maintenance window. Pause automatic deploys and freeze all writers for both databases during backup, migration and verification.

### Backup and migration

Provision protected operator environment scripts and per-database MongoDB Tools YAML files outside the repo. The backup YAML contains the independently verified target and authorized backup credentials. The restore YAML targets an empty **isolated** replica-set database. Repeat this for both EEP and Attendance with the corresponding verified source name, label and restore namespace. Check the restore counts, indexes and ownership projections against the source before proceeding.

```powershell
$ops = 'C:\secure\eep-release'
$db = '<verified-source-database>'
$label = 'eep' # Repeat with attendance and its verified database name.
$restoreDb = "${label}_restorecheck"
$archive = Join-Path $ops "$label-before-v2.archive.gz"
if (Test-Path -LiteralPath $archive) { throw 'Choose a new archive filename' }
mongodump --config="$ops\$label-backup.yml" --db="$db" --archive="$archive" --gzip
if ($LASTEXITCODE) { throw 'Backup failed' }
Get-FileHash -Algorithm SHA256 -LiteralPath $archive
mongorestore --config="$ops\$label-restore-isolated.yml" --archive="$archive" --gzip --nsInclude="$db.*" --nsFrom="$db.*" --nsTo="$restoreDb.*" --stopOnError
if ($LASTEXITCODE) { throw 'Restore rehearsal failed' }
```

Run Attendance first, following its [controlled production runbook](D:/9xero-attendance/docs/attendance-v2/CONTROLLED_PRODUCTION_DEPLOYMENT.md). Load the protected Attendance operator environment and independently verify its `MONGO_URI`. Use the non-writing wrapper for dry runs because default Mongoose model initialization can create collections and indexes. Require zero email conflicts, duplicate employee/day rows, orphans and duplicate references before apply.

```powershell
Set-Location D:\9xero-attendance\backend
node --input-type=module -e "import mongoose from 'mongoose';mongoose.set('autoIndex',false);mongoose.set('autoCreate',false);process.argv[2]='dry-run';await import('./scripts/identity-migration.js');"
if ($LASTEXITCODE) { throw 'Attendance dry run failed' }
# Only after backup/restore and collision review, with writers stopped:
$env:IDENTITY_MIGRATION_CONFIRM = 'reviewed-writers-stopped'
try {
  node scripts/identity-migration.js apply
  if ($LASTEXITCODE) { throw 'Attendance apply failed; keep writers stopped' }
} finally { Remove-Item Env:IDENTITY_MIGRATION_CONFIRM }
```

Repeat the read-only dry run. Verify the `identity-v2` marker, legacy unique email and email/day indexes, `unique_employee_date`, `report_date_employee`, partial unique `employeeRef_1` and identity reservation `_id` uniqueness. Verify the proof-budget TTL and operation/audit indexes after the corresponding upstream capabilities are enabled. Attendance apply is restartable and is not one transaction.

Load the protected EEP operator environment and independently verify `EEP_IDENTITY_MIGRATION_URI` and its explicit database. The EEP scripts disable automatic index and collection creation in dry-run mode. Require zero duplicate groups, non-normalized values, conflicts and invalid IDs. The EEP scripts add indexes only. They do not populate either mapping or change accounts.

```powershell
Set-Location D:\EEP2
$env:EMPLOYEE_IDENTITY_ENABLED = 'false'
$env:EEP_ATTENDANCE_V2_ENABLED = 'false'
$scripts = 'employee-identity-migration.cjs','attendance-v2-index.cjs'
foreach ($script in $scripts) {
  node "backend/scripts/$script" dry-run
  if ($LASTEXITCODE) { throw "Dry run failed: $script" }
}
# Review both results before using the write-authorized URI and proceeding.
$env:EEP_IDENTITY_MIGRATION_CONFIRM = 'reviewed'
try {
  foreach ($script in $scripts) {
    node "backend/scripts/$script" apply
    if ($LASTEXITCODE) { throw "Apply failed: $script" }
  }
} finally { Remove-Item Env:EEP_IDENTITY_MIGRATION_CONFIRM }
foreach ($script in $scripts) {
  node "backend/scripts/$script" dry-run
  if ($LASTEXITCODE) { throw "Verification failed: $script" }
}
@'
const d=connect(process.env.EEP_IDENTITY_MIGRATION_URI);
printjson(d.users.getIndexes().filter(i=>["unique_attendance_identity","unique_attendance_employee_id"].includes(i.name)));
'@ | mongosh --nodb --quiet
```

Expect both indexes to be unique and partial, on string `attendanceIdentityEmail` and string `attendanceEmployeeId` respectively. Review counts and ownership before resuming writers. Migration confirmations and migration-only URIs belong in the operator shell.

### Configuration and cutover

- **EEP Render** (root `backend`, build `npm ci`, start `npm start`, health `/api/v1/health`). Set `NODE_ENV=production`, `DEV_TEST_LOGIN_ENABLED=false`, `EMPLOYEE_IDENTITY_ENABLED=false`, and `EEP_ATTENDANCE_V2_ENABLED=false`. Remove `DEV_TEST_LOGIN_SECRET`. Preserve verified `MONGO_URI`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, existing Asana credentials/workspace and OAuth callback, and set `CLIENT_URL` to the actual Netlify production origin. Configure `ATTENDANCE_API_BASE_URL=https://ninexero-attendence.onrender.com/api/v1/integration/attendance` and `ATTENDANCE_MANAGEMENT_API_BASE_URL=https://ninexero-attendence.onrender.com/api/v1/integration/employees`. Use the existing read key in `ATTENDANCE_API_KEY` and the distinct upstream management key in `ATTENDANCE_MANAGEMENT_API_KEY`. The pilot requires `ATTENDANCE_MANAGEMENT_ENABLED=true`; preserve the current v1 management setting before the pilot.
- **Attendance Render**. Preserve the existing production environment listed in its runbook, particularly DB, JWT/OTP, extension ID, approved sender and read integration settings. Initial release uses `EEP_INTEGRATION_ENABLED=true` for existing readers and `EEP_EMPLOYEE_MANAGEMENT_ENABLED=false`, `ATTENDANCE_IDENTITY_V2_ENABLED=false`, `ATTENDANCE_PERSONAL_EMAIL_ENABLED=false`, `ATTENDANCE_EMAIL_REPLACEMENT_ENABLED=false` for new operations. Keep `GOOGLE_SHEETS_ENABLED=false` and `MAILBOX_PROOF_VALIDITY_MINUTES=30`. `EEP_API_KEY` and `EEP_EMPLOYEE_MANAGEMENT_API_KEY` must match only their respective EEP counterparts.
- **Netlify** (base `frontend`, build `npm run build`, publish `dist`). Use production build variables `VITE_API_BASE_URL=https://eep-oe65.onrender.com/api/v1` and `VITE_GOOGLE_CLIENT_ID=<existing production OAuth client ID>`. Verify the Render host matches the live service. Keep backend keys, database URIs, development helpers, synthetic fixtures and local extension output out of the deployed artifacts.

1. Deploy Attendance, then EEP backend, then Netlify with the new features off. Confirm existing approved logins and v1 reads before enabling either identity feature. Enable EEP employee identity only after the reviewed index and staging parity checks.
2. Prepare a protected, HR-reviewed list of existing Attendance identities and their exact EEP IDs and read the current access versions. Enable upstream identity v2 and management, then use EEP's `map` flow in an agreed EEP Attendance maintenance window. Do not turn on production EEP v2 for a small cohort on the shared portal: its global switch excludes unmapped users from company reports, and writing the first EEP stable binding changes the legacy rollback behavior. Reconcile the reporting population and verify representative histories and exports before reopening the public views. Keep staged pilots on isolated environments until the cutover is approved.
3. Enable personal Gmail after stable-history and real login sign-off. Enable replacement last. Validate the distinct OTP and HR confirmation deadlines, revoked access, concurrent decisions and durable retry. `proofExpiresAt` is the HR confirmation deadline after mailbox verification; the separate OTP lifetime still applies before verification.

After persisting stable mappings, keep EEP stable readers available during rollback. Turning off `EEP_ATTENDANCE_V2_ENABLED` breaks mapped employees' reads. Turning off `ATTENDANCE_MANAGEMENT_ENABLED` in EEP also breaks this version's v2 client configuration, including reads. Freeze new mutations by restricting the management write path while retaining required read capabilities and credentials; verify lifecycle recovery before reopening writes. Keep the identity-aware binary, indexes, mappings, reservations, session versions and operation/audit data. Never restore a pre-migration backup over live production; restore to an isolated namespace and reconcile subsequent writes separately.
