[CmdletBinding()]
param([string]$ResumeDirectory)
$ErrorActionPreference = 'Stop'
Get-Command node.exe,mongod.exe,whoami.exe,icacls.exe,certutil.exe,netstat.exe -ErrorAction Stop | Out-Null
foreach ($tool in 'mongodump.exe','mongorestore.exe') {
    if (!(Test-Path -LiteralPath (Join-Path 'C:\Program Files\MongoDB\Tools\100\bin' $tool))) {
        throw "Missing MongoDB Database Tool: $tool"
    }
}
foreach ($name in 'attendance-backup.yml','eep-backup.yml','attendance-migration.yml','eep-migration.yml') {
    if (!(Test-Path -LiteralPath (Join-Path 'C:\secure\eep-release' $name))) {
        throw "Create the protected $name profile before starting."
    }
}
if ($ResumeDirectory) {
    & node.exe (Join-Path $PSScriptRoot 'backend\scripts\release-rehearsal.cjs') resume $ResumeDirectory
} else {
    & node.exe (Join-Path $PSScriptRoot 'backend\scripts\release-rehearsal.cjs') guided
}
if ($LASTEXITCODE -ne 0) {
    throw 'Setup stopped. Keep writers stopped if migration apply began. Review the reported failure before retrying.'
}
