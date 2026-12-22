# Coordinated EEP and Attendance release

Run production commands only after the maintenance window, release SHAs, rollback owner, and current provider settings are approved. Set Render Auto-Deploy to Off and lock the current Netlify production deploy before the release branch push or production merge. Verify which branch each service tracks. Locking keeps the current Netlify site live while the new build is reviewed. [Render deployment controls](https://render.com/docs/deploys) · [Netlify publish lock](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#locked-deploys)

## 1. Review and push release branches

Use separate review branches. Verify `origin` is the intended repository. Start with an empty index and stop on any nonzero exit. Compare the reviewed candidate to the current production branch before staging. Keep local launchers, inbox helpers, generated ZIPs, database archives, environment files and private mapping plans out of the release.

```powershell
Set-Location D:\9xero-attendance
git fetch origin --prune
git merge-base --is-ancestor origin/main HEAD
if ($LASTEXITCODE) { throw 'Review and integrate upstream Attendance changes first' }
if (git diff --cached --name-only) { throw 'Review existing staged changes first' }
git switch -c release/attendance-2.0.0
if ($LASTEXITCODE) { throw 'Release branch was not created' }
git add -- backend/.env.example backend/src backend/scripts/identity-migration.js backend/scripts/identity-preview.js backend/test extension/public/manifest.json extension/src extension/test docs/attendance-v2 docs/qa/HR_EXTENSION_INSTALLATION.md
if ($LASTEXITCODE) { throw 'Attendance staging failed' }
git diff --cached --check
if ($LASTEXITCODE) { throw 'Attendance staged diff failed validation' }
git diff --cached --stat
# After staged review:
git commit -m "Prepare Attendance 2.0.0 identity and reporting release"
if ($LASTEXITCODE) { throw 'Attendance commit failed' }
git push --set-upstream origin release/attendance-2.0.0
if ($LASTEXITCODE) { throw 'Attendance push failed' }
git rev-parse HEAD
```

```powershell
Set-Location D:\EEP2
git fetch origin --prune
git merge-base --is-ancestor origin/main HEAD
if ($LASTEXITCODE) { throw 'Review and integrate upstream EEP changes first' }
if (git diff --cached --name-only) { throw 'Review existing staged changes first' }
git switch -c release/eep-identity-attendance-v2
if ($LASTEXITCODE) { throw 'Release branch was not created' }
git add -- backend/.env.example backend/src backend/test backend/scripts/employee-identity-migration.cjs backend/scripts/attendance-v2-index.cjs backend/scripts/employee-identity-browser.cjs backend/scripts/attendance-v2-browser.cjs backend/scripts/performance-browser.cjs backend/scripts/responsive-browser.cjs frontend/src docs/attendance-access docs/employee-identity docs/responsiveness
if ($LASTEXITCODE) { throw 'EEP staging failed' }
git diff --cached --check
if ($LASTEXITCODE) { throw 'EEP staged diff failed validation' }
git diff --cached --stat
# After staged review:
git commit -m "Prepare EEP identity, Attendance v2 and responsive frontend release"
if ($LASTEXITCODE) { throw 'EEP commit failed' }
git push --set-upstream origin release/eep-identity-attendance-v2
if ($LASTEXITCODE) { throw 'EEP push failed' }
git rev-parse HEAD
```

Review and merge each release branch through the normal protected branch workflow. Record the actual deployable SHAs after merge. Do not force-push or deploy an unreviewed branch. If a tree changes after packaging, rebuild the extension from the reviewed tree.

## 2. Backup and restore rehearsal

Install MongoDB Database Tools on the operator host. Create an encrypted, access-restricted `C:\secure\eep-release` directory off-repo. For each service create `<label>-backup.yml` and `<label>-restore-isolated.yml`, each containing just one `uri: "mongodb+srv://.../<explicit-db>"` line. Supply the actual credentials privately. Use a read-only backup account scoped to the verified source and a restore account scoped to a separate isolated cluster. Use the same supported MongoDB major version or FCV. Rehearse before production; repeat the archive and verification in the approved window with all writers stopped. Flags alone do not stop writers. [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) · [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/)

Paste these functions into the operator session. Enter hostnames and exact database names independently from the database inventory. The restore must target a new empty namespace on a separate host.

```powershell
$ErrorActionPreference = 'Stop'
$ops = 'C:\secure\eep-release'
Get-Command mongodump,mongorestore,mongosh -ErrorAction Stop | Out-Null

function Assert-DbTarget([string]$Uri,[string]$ExpectedHost,[string]$ExpectedDb) {
  if ($ExpectedDb -notmatch '^[a-zA-Z0-9_-]+$' -or !$ExpectedHost) { throw 'Supply a verified host and explicit database' }
  try { $u = [uri]$Uri } catch { throw 'Invalid database connection configuration' }
  if ($u.Scheme -ne 'mongodb+srv' -or $u.Host -ine $ExpectedHost -or
      [uri]::UnescapeDataString($u.AbsolutePath) -cne "/$ExpectedDb") { throw 'Database target differs from approved inventory' }
}

function Read-ToolsUri([string]$Yaml) {
  $lines = @(Get-Content -LiteralPath $Yaml | Where-Object { $_ -match '\S' -and $_ -notmatch '^\s*#' })
  if ($lines.Count -ne 1 -or $lines[0] -notmatch '^uri:\s*"([^"]+)"\s*$') { throw 'Expected a single quoted uri entry in Tools config' }
  return $Matches[1]
}

function Get-DbManifest([string]$Uri) {
  $env:RELEASE_MANIFEST_URI = $Uri
  $query = Join-Path ([IO.Path]::GetTempPath()) ("eep-db-manifest-" + [guid]::NewGuid().ToString('N') + '.js')
  try {
    $js = @'
const d=connect(process.env.RELEASE_MANIFEST_URI);
const c=d.getCollectionInfos({type:"collection"}).sort((a,b)=>a.name.localeCompare(b.name));
print(JSON.stringify(c.map(v=>({name:v.name,count:d.getCollection(v.name).countDocuments({}),
indexes:d.getCollection(v.name).getIndexes().sort((a,b)=>a.name.localeCompare(b.name)).map(i=>({
name:i.name,key:i.key,unique:!!i.unique,sparse:!!i.sparse,expireAfterSeconds:i.expireAfterSeconds??null,partialFilterExpression:i.partialFilterExpression??null
}))}))));
'@
    [IO.File]::WriteAllText($query, $js)
    $data = mongosh --nodb --quiet --file $query
    if ($LASTEXITCODE -or @($data).Count -ne 1) { throw 'Could not verify collection counts and indexes' }
    return [string]$data
  } finally {
    Remove-Item Env:RELEASE_MANIFEST_URI -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $query) { Remove-Item -LiteralPath $query }
  }
}

function Backup-And-Rehearse([ValidateSet('eep','attendance')][string]$Label,
    [string]$SourceHost,[string]$SourceDb,[string]$RestoreHost,[string]$RestoreDb) {
  if ($SourceHost -ieq $RestoreHost -or $RestoreDb -notmatch "^$($Label)_restorecheck_[a-zA-Z0-9_-]+$") { throw 'Restore target must be isolated' }
  if ((Read-Host "Type $Label WRITERS STOPPED to proceed") -cne "$Label WRITERS STOPPED") { throw 'Maintenance authorization missing' }
  $backup = Join-Path $ops "$Label-backup.yml"
  $restore = Join-Path $ops "$Label-restore-isolated.yml"
  $src = Read-ToolsUri $backup
  $dst = Read-ToolsUri $restore
  Assert-DbTarget $src $SourceHost $SourceDb
  Assert-DbTarget $dst $RestoreHost $RestoreDb
  if ((Get-DbManifest $dst) -cne '[]') { throw 'Rehearsal database is not empty' }
  $before = Get-DbManifest $src
  if ($before -ceq '[]') { throw 'Approved source is empty; verify target' }
  $archive = Join-Path $ops ("$Label-" + [guid]::NewGuid().ToString('N') + '.archive.gz')
  mongodump --config="$backup" --db="$SourceDb" --archive="$archive" --gzip
  if ($LASTEXITCODE) { throw 'Backup failed; do not migrate' }
  Get-FileHash -Algorithm SHA256 -LiteralPath $archive
  mongorestore --config="$restore" --archive="$archive" --gzip --nsInclude="$SourceDb.*" --nsFrom="$SourceDb.*" --nsTo="$RestoreDb.*" --stopOnError
  if ($LASTEXITCODE) { throw 'Restore rehearsal failed; do not migrate' }
  if ((Get-DbManifest $dst) -cne $before) { throw 'Restore counts or index definitions differ; do not migrate' }
  $before | Set-Content -LiteralPath "$archive.manifest.json" -Encoding UTF8
}

Backup-And-Rehearse attendance '<approved-source-host>' '<attendance-db>' '<isolated-host>' '<attendance_restorecheck_run-id>'
Backup-And-Rehearse eep '<approved-source-host>' '<eep-db>' '<isolated-host>' '<eep_restorecheck_run-id>'
```

On the isolated restores, compare HR-approved identity/ownership projections and run the staging smoke checks below. Restrict access and use mock mail or explicitly approved staging addresses. A matching archive manifest is a rehearsal gate, not proof every document is semantically correct.

### Local replica set alternative

For one guided session, run `powershell -ExecutionPolicy Bypass -File D:\EEP2\production-identity-setup.ps1`. Prepare the two existing backup profiles and matching write-authorized `attendance-migration.yml` and `eep-migration.yml` first. The guide displays the targets once, requests confirmation of stopped writers/encrypted storage, runs the backup and local rehearsal, then checks the production sources again. It requires the exact phrase `APPLY BOTH PRODUCTION MIGRATIONS` immediately before production apply. Press Enter at that prompt to finish with backups and rehearsal only. Activation instructions are printed after successful apply; Render flags require the separate coordinated HR activation steps below.

Use a trusted Windows operator host with encrypted local storage under `C:\secure\eep-release`, MongoDB Database Tools, and a compatible `mongod.exe` on PATH. The local helper requires an available loopback port 37039 and checks the server major versions. It protects its new run folder with an operator-only ACL, authenticates the local replica set, and never starts the EEP or Attendance apps. Supply the existing `attendance-backup.yml` and `eep-backup.yml` files. No additional Atlas deployment is needed.

```powershell
Set-Location D:\EEP2
# Stop both production writers first and verify the source host/database pairs.
node backend/scripts/release-rehearsal.cjs rehearse
# Separate approved window only. Supply verified attendance-migration.yml and
# eep-migration.yml with write privileges on those same production databases.
node backend/scripts/release-rehearsal.cjs apply 'C:\secure\eep-release\local-rehearsal-<run>\rehearsal.json'
```

The first command checks restored document counts and index definitions, runs both migrations solely on the restored databases, and checks the marker, required indexes and fingerprints of protected employee/attendance documents. It stops the loopback server and writes a receipt only after all checks pass. Protect the retained archive and local data files under the operator retention policy. The second command checks the receipt, archive checksums, current source manifests, protected document fingerprints and read-only dry runs before any migration writes. A changed source requires a fresh backup and rehearsal. If either production write fails, keep writers stopped and investigate. The helper never activates feature flags.

## 3. Migration commands

Keep writers stopped. Populate `MONGO_URI` for Attendance and `EEP_IDENTITY_MIGRATION_URI` for EEP from protected, separate operator profiles. Use read-only principals for dry runs, then switch to the write-authorized migration accounts only for apply. Run `Assert-DbTarget $env:MONGO_URI <approved-attendance-host> <attendance-db>` or `Assert-DbTarget $env:EEP_IDENTITY_MIGRATION_URI <approved-eep-host> <eep-db>` immediately before **each** dry run and apply. When loading Attendance's operator profile set `DOTENV_CONFIG_PATH` to a verified nonexistent off-repo file and supply its required backend environment explicitly. Keep `GOOGLE_SHEETS_ENABLED=false`.

- Run the exact read-only Attendance dry run, duplicate-reference preflight, reviewed apply and post-apply checks in sections 2–3 of the [Attendance operator runbook](D:/9xero-attendance/docs/attendance-v2/CONTROLLED_PRODUCTION_DEPLOYMENT.md). Use the dry-run wrapper that disables Mongoose auto-index and auto-create. An interrupted apply must be investigated before resuming writers.
- Run both EEP dry runs, then apply `employee-identity-migration.cjs` and `attendance-v2-index.cjs` with the reviewed confirmation and repeat the dry runs. Use the exact commands in [EEP backup and migration](DEPLOYMENT_GUIDE.md#backup-and-migration). Require zero reported duplicate/conflict/invalid counts. Verify the migration marker, legacy Attendance unique indexes, `unique_employee_date`, `report_date_employee`, unique string `employeeRef`, and EEP's two partial unique indexes. Verify proof-budget TTL and management audit/operation indexes before enabling their features.

## 4. Provider settings, release and reconciliation

| Service | Initial configuration |
| --- | --- |
| Attendance Render | Root `backend`, build `npm ci`, start `npm start`, health `/api/health`. `NODE_ENV=production`; preserve verified `MONGO_URI`, JWT/OTP, existing Resend sender/credentials, office settings, and `CHROME_EXTENSION_ID=jbiejifmmpkfohbobkdbpebemlcjibmf`. `EEP_INTEGRATION_ENABLED=true`; preserve `EEP_API_KEY`. `ATTENDANCE_IDENTITY_V2_ENABLED=false`, `ATTENDANCE_PERSONAL_EMAIL_ENABLED=false`, `ATTENDANCE_EMAIL_REPLACEMENT_ENABLED=false`, `GOOGLE_SHEETS_ENABLED=false`, `MAILBOX_PROOF_VALIDITY_MINUTES=30`. Preserve existing v1 management only if already used; otherwise `EEP_EMPLOYEE_MANAGEMENT_ENABLED=false` until its gate. |
| EEP Render | Root `backend`, build `npm ci`, start `npm start`, health `/api/v1/health`. `NODE_ENV=production`, `DEV_TEST_LOGIN_ENABLED=false`, remove `DEV_TEST_LOGIN_SECRET`. `EMPLOYEE_IDENTITY_ENABLED=false`, `EEP_ATTENDANCE_V2_ENABLED=false`. Preserve verified Mongo, JWT, Google and Asana settings. Preserve `CLIENT_URL` for approved Netlify/custom origins. Set `ATTENDANCE_API_BASE_URL=https://ninexero-attendence.onrender.com/api/v1/integration/attendance` and `ATTENDANCE_MANAGEMENT_API_BASE_URL=https://ninexero-attendence.onrender.com/api/v1/integration/employees`. `ATTENDANCE_API_KEY` matches upstream `EEP_API_KEY`; the distinct `ATTENDANCE_MANAGEMENT_API_KEY` matches upstream `EEP_EMPLOYEE_MANAGEMENT_API_KEY`. Preserve existing v1 `ATTENDANCE_MANAGEMENT_ENABLED` until enabling approved v2 management. |
| EEP Netlify Production | Base `frontend`, build `npm run build`, publish `dist`, preserve SPA redirects. `VITE_API_BASE_URL=https://eep-oe65.onrender.com/api/v1` after verifying the live Render URL. `VITE_GOOGLE_CLIENT_ID=<existing production OAuth client ID>`. All backend secrets remain on Render. |

Use the reviewed Node 22 runtime and existing provider-supplied port. Never set migration confirmation variables on Render. Keep the two integration secrets separate. See [Render environment variables](https://render.com/docs/configure-environment-variables) and [Netlify build variables](https://docs.netlify.com/build/configure-builds/environment-variables/).

The current extension candidate is `9xero-attendance-2.0.0-production.zip`. Its SHA-256 is `73865BA1E9D9A7DB2A4A43B7B370AD43A1C344DBF1EBEF959DF09E2B3A40D23D`. The ZIP preserves the production Chrome ID and API host. It passed the focused legacy backend and EEP compatibility checks, extension lint and geolocation tests, and unpacked Chrome with intercepted API responses. Record the approved Attendance commit next to the checksum. Rebuild if the approved tree differs, and distribute only after the deployed backend passes its smoke check.

1. Stage both Render environment sets with Save only. Manually deploy the approved Attendance commit, then the EEP backend commit. Publish the matching Netlify production build from its deploy detail page after both health checks pass. Keep new flags off. Verify existing company users on the currently installed extension, v1 EEP daily/history reads, portal auth and role screens. Distribute the new ZIP only after the deployed Attendance backend passes this smoke test.
2. Independently enable EEP employee identity after the protected-restored Asana and account checks. Build a private HR mapping plan from immutable EEP `User._id` and Attendance `Employee._id`. Run the read-only Attendance mapping-preview command in section 4 of its operator runbook. Resolve ambiguous/unmatched accounts manually; do not blanket-import or approve existing people. Verify reservation coverage, including accounts created since the original dry run.
3. Stage authenticated pilot tests on an isolated environment first. For actual cutover, enable upstream identity v2 and required management, then EEP v2 and management **inside a controlled EEP Attendance maintenance window**. Use `Link existing Attendance account` for reviewed existing users and keep the operation's original request ID and version for uncertain retries. EEP v2 reporting excludes unmapped employees; reconcile the reporting population and verify totals, history and CSV before reopening public reports. Coordinate this global switch with HR.
4. Enable `ATTENDANCE_PERSONAL_EMAIL_ENABLED=true` only after approved Gmail login/delivery works. Enable `ATTENDANCE_EMAIL_REPLACEMENT_ENABLED=true` last after verification, recovery and stable-report checks. Sheets stays off.

## 5. Smoke and rollback

- Check Attendance `/api/health` and EEP `/api/v1/health`, loaded release SHAs, Netlify sign-in and refresh, and production `/auth/dev-email` is unavailable. Verify legacy-approved company login, current extension status and EEP v1 daily/history before pilot activation. For an explicitly approved real attendance action, use a real device and legitimate check-in/out only; use staging for test writes and races.
- Verify HR and CEO see only their intended directory and access actions; an employee cannot use management routes. Spot-check Asana-linked account, goals, WES, PKT timestamps, CSV totals, and incomplete/no-record semantics. During v2 activation verify both capabilities, retained historical email provenance and stable-ID results across replacement, approved real proof delivery, the 30-minute confirmation deadline, and replay/revocation on staging.
- Before stable bindings and v2 decisions exist, keep new flags off and redeploy the last compatible backend/frontend releases if necessary. After bindings exist, keep EEP v2 stable readers and EEP management configuration available for v2 client initialization. Freeze new administrative decisions and replacements if needed. Keep upstream identity v2 and personal access enabled where already used. Preserve identity/reservation/index, audit/outbox, history and session state. Never overwrite production with the pre-migration archive; restore in isolation and reconcile subsequent writes. Use the original request ID/payload for uncertain results.
