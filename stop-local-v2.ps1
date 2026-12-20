[CmdletBinding()]
param([switch] $Quiet)

$ErrorActionPreference = 'Stop'
$control = Join-Path ([IO.Path]::GetTempPath()) 'eep-local-v2'
if (!(Test-Path -LiteralPath $control)) {
    if (!$Quiet) { Write-Host 'No EEP local v2 session is running.' }
    return
}
$stateFile = Join-Path $control 'state.json'
try {
    $lock = [IO.File]::Open((Join-Path $control 'session.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
} catch {
    throw 'The local v2 setup is busy. Wait for startup to finish before stopping it.'
}
try {
    if (!(Test-Path -LiteralPath $stateFile)) {
        if (!$Quiet) { Write-Host 'No EEP local v2 session is running.' }
        return
    }
    $state = Get-Content -Raw -LiteralPath $stateFile | ConvertFrom-Json
    $jobs = @($state.Processes)
    [array]::Reverse($jobs)
    foreach ($job in $jobs) {
        $process = Get-Process -Id $job.Id -ErrorAction SilentlyContinue
        if (!$process) { continue }
        try { $started = $process.StartTime.ToUniversalTime().Ticks.ToString() }
        catch {
            if ($process.HasExited) { continue }
            throw
        }
        if ($started -ne $job.StartTicks -or $process.ProcessName -ne $job.Name) { continue }
        if (!$process.HasExited) {
            $process.Kill()
            if (!$process.WaitForExit(5000)) { throw "Local process '$($job.Service)' did not exit." }
        }
    }
    Remove-Item -LiteralPath $stateFile
    if (!$Quiet) { Write-Host 'Stopped this local v2 session. Its logs and build remain in the printed session folder.' }
} finally {
    $lock.Dispose()
}
