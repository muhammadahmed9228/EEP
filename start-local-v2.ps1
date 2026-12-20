[CmdletBinding()]
param(
    [string] $AttendanceRoot = 'D:\9xero-attendance',
    [securestring] $LoginSecret
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$runtime = Join-Path $backend 'scripts\local-v2-runtime.cjs'
$attendanceBackend = Join-Path $AttendanceRoot 'backend'
$extension = Join-Path $AttendanceRoot 'extension'
$node = (Get-Command node.exe -ErrorAction Stop).Source
$mongod = (Get-Command mongod.exe -ErrorAction Stop).Source
foreach ($path in @("$backend\node_modules\mongoose", "$attendanceBackend\node_modules\mongoose",
                   "$frontend\node_modules\vite", "$extension\node_modules\vite")) {
    if (!(Test-Path -LiteralPath $path -PathType Container)) { throw "Install project dependencies first. Missing $path" }
}

$control = Join-Path ([IO.Path]::GetTempPath()) 'eep-local-v2'
$null = [IO.Directory]::CreateDirectory($control)
$stateFile = Join-Path $control 'state.json'
try {
    $lock = [IO.File]::Open((Join-Path $control 'session.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
} catch { throw 'The local v2 setup is already starting or stopping.' }

$run = $null
$jobs = [Collections.Generic.List[object]]::new()
$ownsSession = $false
$failed = $false

function New-Secret {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}

function Save-Session {
    $json = ConvertTo-Json -Depth 4 -InputObject @{ Run = $run; Processes = @($jobs.ToArray()) }
    $next = "$stateFile.next"
    [IO.File]::WriteAllText($next, $json)
    if ([IO.File]::Exists($stateFile)) {
        $backup = "$stateFile.previous"
        [IO.File]::Replace($next, $stateFile, $backup)
        [IO.File]::Delete($backup)
    }
    else { [IO.File]::Move($next, $stateFile) }
}

function Test-Port([int] $Port) {
    $socket = [Net.Sockets.TcpClient]::new()
    try {
        $pending = $socket.ConnectAsync('127.0.0.1', $Port)
        return ($pending.Wait(150) -and $socket.Connected)
    } catch { return $false }
    finally { $socket.Dispose() }
}

function Start-LocalProcess($Service, $Exe, $Arguments, $Directory, $Variables) {
    $allow = @('SystemRoot','WINDIR','PATH','PATHEXT','COMSPEC','TEMP','TMP','USERPROFILE',
               'LOCALAPPDATA','APPDATA','ProgramFiles','ProgramFiles(x86)','SystemDrive')
    $original = [Environment]::GetEnvironmentVariables('Process')
    try {
        foreach ($key in $original.Keys) {
            if ($key -notin $allow) { [Environment]::SetEnvironmentVariable($key, $null, 'Process') }
        }
        foreach ($key in $Variables.Keys) {
            [Environment]::SetEnvironmentVariable($key, [string] $Variables[$key], 'Process')
        }
        $commandLine = ($Arguments | ForEach-Object { '"' + $_ + '"' }) -join ' '
        $process = Start-Process -FilePath $Exe -ArgumentList $commandLine -WorkingDirectory $Directory `
            -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $run "$Service.log") `
            -RedirectStandardError (Join-Path $run "$Service.err.log")
    } finally {
        $current = [Environment]::GetEnvironmentVariables('Process')
        foreach ($key in $current.Keys) {
            if (!$original.Contains($key)) { [Environment]::SetEnvironmentVariable($key, $null, 'Process') }
        }
        foreach ($key in $original.Keys) {
            [Environment]::SetEnvironmentVariable($key, [string] $original[$key], 'Process')
        }
    }
    try {
        $null = $process.Handle
        $started = $process.StartTime.ToUniversalTime().Ticks.ToString()
    }
    catch { throw "$Service exited at startup. See $run\$Service.err.log" }
    $jobs.Add(@{ Id = $process.Id; Name = $process.ProcessName; StartTicks = $started; Service = $Service })
    try { Save-Session }
    catch {
        if (!$process.HasExited) { $process.Kill(); $null = $process.WaitForExit(5000) }
        throw
    }
    $process
}

function Invoke-LocalStep($Step, $Arguments, $Directory, $Variables) {
    $process = Start-LocalProcess $Step $node $Arguments $Directory $Variables
    if (!$process.WaitForExit(120000)) { throw "$Step timed out. See $run\$Step.err.log" }
    if ($process.ExitCode -ne 0) { throw "$Step failed (exit '$($process.ExitCode)'). See $run\$Step.log and $run\$Step.err.log" }
}

function Wait-Local($Service, $Process, $Probe) {
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if ($Process.HasExited) { throw "$Service exited. See $run\$Service.err.log" }
        try { if (& $Probe) { return } } catch { }
        Start-Sleep -Milliseconds 500
    }
    throw "$Service did not become ready. See $run\$Service.err.log"
}

function New-InboxCertificate($Password) {
    $rsa = [Security.Cryptography.RSA]::Create(2048)
    try {
        $request = [Security.Cryptography.X509Certificates.CertificateRequest]::new(
            'CN=localhost', $rsa, [Security.Cryptography.HashAlgorithmName]::SHA256,
            [Security.Cryptography.RSASignaturePadding]::Pkcs1)
        $names = [Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
        $names.AddDnsName('localhost')
        $names.AddIpAddress([Net.IPAddress]::Loopback)
        $request.CertificateExtensions.Add($names.Build())
        $cert = $request.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-5), [DateTimeOffset]::Now.AddDays(2))
        try {
            [IO.File]::WriteAllBytes((Join-Path $run 'smtp.pfx'), $cert.Export('Pfx', $Password))
            $encoded = [Convert]::ToBase64String($cert.RawData, 'InsertLineBreaks')
            [IO.File]::WriteAllText((Join-Path $run 'smtp-ca.pem'), "-----BEGIN CERTIFICATE-----`n$encoded`n-----END CERTIFICATE-----`n")
        } finally { $cert.Dispose() }
    } finally { $rsa.Dispose() }
}

try {
    if (Test-Path -LiteralPath $stateFile) { throw "A local session is recorded. Run .\stop-local-v2.ps1 before starting a fresh one." }
    foreach ($port in 37029,1465,8025,5001,5000,5173) {
        if (Test-Port $port) { throw "Port $port is already in use. The existing process was left alone." }
    }
    if (!$LoginSecret) { $LoginSecret = Read-Host 'Choose a disposable EEP development login secret' -AsSecureString }
    if ($LoginSecret.Length -lt 8) { throw 'Use a local test secret of at least 8 characters.' }
    $login = [Net.NetworkCredential]::new('', $LoginSecret).Password
    $run = Join-Path $control ([guid]::NewGuid().ToString('N'))
    $null = [IO.Directory]::CreateDirectory((Join-Path $run 'mongo'))
    Save-Session
    $ownsSession = $true
    $address = 'mongodb://127.0.0.1:37029'
    $attendanceUri = "$address/attendance_local?replicaSet=eepidentity"
    $eepUri = "$address/eep_local?replicaSet=eepidentity"
    $read = New-Secret
    $management = New-Secret
    $smtp = New-Secret
    $certPass = New-Secret
    $common = @{
        EEP_LOCAL_RUN_DIR = $run; EEP_LOCAL_BACKEND = $backend; EEP_LOCAL_ATTENDANCE = $attendanceBackend
        DOTENV_CONFIG_PATH = (Join-Path $run 'unused.env'); DOTENV_CONFIG_QUIET = 'true'
    }
    $mongo = Start-LocalProcess 'mongo' $mongod @('--dbpath', (Join-Path $run 'mongo'), '--port','37029',
        '--bind_ip','127.0.0.1','--replSet','eepidentity') $run @{}
    Wait-Local mongo $mongo { Test-Port 37029 }
    Invoke-LocalStep 'mongo-init' @($runtime, 'mongo-init') $backend $common

    $att = $common + @{
        NODE_ENV='development'; PORT='5001'; MONGO_URI=$attendanceUri; COMPANY_DOMAIN='9xero.com'
        TIMEZONE='Asia/Karachi'; OFFICE_START_TIME='10:00:00'; LATE_THRESHOLD='10:15:00'; OFFICE_END_TIME='18:00:00'
        OFFICE_ADDRESS='Local test office'; OFFICE_LATITUDE='0'; OFFICE_LONGITUDE='0'; OFFICE_RADIUS_METERS='150'
        JWT_SECRET=(New-Secret); OTP_SECRET=(New-Secret); OTP_EXPIRY_MINUTES='5'
        EMAIL_PROVIDER='smtp'; SMTP_HOST='127.0.0.1'; SMTP_PORT='1465'; SMTP_SECURE='true'
        SMTP_USER='eefixture'; SMTP_PASS=$smtp; SMTP_FROM='fixture@example.invalid'
        NODE_EXTRA_CA_CERTS=(Join-Path $run 'smtp-ca.pem')
        EEP_API_KEY=$read; EEP_EMPLOYEE_MANAGEMENT_API_KEY=$management; GOOGLE_SHEETS_ENABLED='false'
        EEP_INTEGRATION_ENABLED='false'; EEP_EMPLOYEE_MANAGEMENT_ENABLED='false'; ATTENDANCE_IDENTITY_V2_ENABLED='false'
        ATTENDANCE_PERSONAL_EMAIL_ENABLED='false'; ATTENDANCE_EMAIL_REPLACEMENT_ENABLED='false'
    }
    New-InboxCertificate $certPass
    $inbox = Start-LocalProcess 'inbox' $node @($runtime,'inbox') $backend ($common + @{
        SMTP_USER=$att.SMTP_USER; SMTP_PASS=$smtp; EEP_LOCAL_SMTP_PFX_PASSWORD=$certPass
    })
    Wait-Local inbox $inbox { (Test-Port 1465) -and (Test-Port 8025) }
    Invoke-LocalStep 'attendance-dry-run' @('scripts/identity-migration.js','dry-run') $attendanceBackend $att
    Invoke-LocalStep 'attendance-migration' @('scripts/identity-migration.js','apply') $attendanceBackend (
        $att + @{ IDENTITY_MIGRATION_CONFIRM='reviewed-writers-stopped' })

    $eep = $common + @{
        NODE_ENV='development'; PORT='5000'; MONGO_URI=$eepUri; JWT_SECRET=(New-Secret)
        CLIENT_URL='http://localhost:5173'; GOOGLE_CLIENT_ID='local-fixture.apps.googleusercontent.com'
        DEV_TEST_LOGIN_ENABLED='true'; DEV_TEST_LOGIN_SECRET=$login
        EMPLOYEE_IDENTITY_ENABLED='false'; EEP_ATTENDANCE_V2_ENABLED='false'
        EEP_IDENTITY_MIGRATION_URI=$eepUri; EEP_IDENTITY_MIGRATION_CONFIRM='reviewed'
        ATTENDANCE_MANAGEMENT_ENABLED='true'; ATTENDANCE_MANAGEMENT_API_KEY=$management
        ATTENDANCE_MANAGEMENT_API_BASE_URL='http://localhost:5001/api/v1/integration/employees'
        ATTENDANCE_API_KEY=$read; ATTENDANCE_API_BASE_URL='http://localhost:5001/api/v1/integration/attendance'
    }
    Invoke-LocalStep 'seed-eep' @($runtime,'seed') $backend $eep
    foreach ($script in 'employee-identity-migration.cjs','attendance-v2-index.cjs') {
        $label = [IO.Path]::GetFileNameWithoutExtension($script)
        foreach ($mode in 'dry-run','apply') {
            Invoke-LocalStep "$label-$mode" @("scripts/$script",$mode) $backend $eep
        }
    }
    foreach ($flag in 'EEP_INTEGRATION_ENABLED','EEP_EMPLOYEE_MANAGEMENT_ENABLED','ATTENDANCE_IDENTITY_V2_ENABLED',
                      'ATTENDANCE_PERSONAL_EMAIL_ENABLED','ATTENDANCE_EMAIL_REPLACEMENT_ENABLED') { $att[$flag] = 'true' }
    $attService = Start-LocalProcess 'attendance' $node @($runtime,'attendance') $attendanceBackend $att
    Wait-Local attendance $attService {
        $caps = Invoke-RestMethod 'http://127.0.0.1:5001/api/v2/integration/attendance/capabilities' -TimeoutSec 2 -Headers @{'x-api-key'=$read}
        $caps.bulkReporting -and $caps.verificationStatus
    }
    Invoke-LocalStep 'verify-indexes' @($runtime,'indexes') $backend $common
    $eep.EMPLOYEE_IDENTITY_ENABLED = 'true'
    $eep.EEP_ATTENDANCE_V2_ENABLED = 'true'
    $eepService = Start-LocalProcess 'eep' $node @($runtime,'eep') $backend $eep
    Wait-Local eep $eepService { (Invoke-RestMethod 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 2) -ne $null }
    $ui = Start-LocalProcess 'frontend' $node @($runtime,'frontend') $frontend ($common + @{
        VITE_API_BASE_URL='http://localhost:5000/api/v1'; VITE_GOOGLE_CLIENT_ID='local-fixture.apps.googleusercontent.com'
    })
    Wait-Local frontend $ui { (Invoke-WebRequest 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 }
    Invoke-LocalStep 'extension' @($runtime,'extension') $extension ($common + @{
        VITE_API_BASE_URL='http://localhost:5001/api'
    })

    Write-Host 'EEP portal   http://localhost:5173'
    Write-Host 'EEP API      http://localhost:5000/api/v1'
    Write-Host 'Attendance   http://localhost:5001/api'
    Write-Host 'OTP inbox    http://127.0.0.1:8025'
    Write-Host "Extension    $(Join-Path $run 'extension')"
    Write-Host "Session logs $run"
    Write-Host 'Use Sign in for local testing with hr@example.invalid, ceo@example.invalid, or employee@example.invalid and the secret you entered.'
    Write-Host 'As HR, authorize fixture.eep@9xero.com for the synthetic employee under People > Attendance Access. Use the unpacked extension and local inbox to complete OTP.'
} catch {
    $failed = $true
    throw
} finally {
    $lock.Dispose()
    if ($failed -and $ownsSession) { & (Join-Path $root 'stop-local-v2.ps1') -Quiet }
}
