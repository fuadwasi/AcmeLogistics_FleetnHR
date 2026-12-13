# Starts the API with a working SQL Server, choosing the best available option.
#
#   1. Docker Compose SQL Server (documented deployment path)
#   2. SQL Server LocalDB (fallback when the Docker engine cannot run containers)
#
# Both options are SQL Server and the API applies the EF Core migration and the
# idempotent seed on startup, so the surface that follows is identical.

[CmdletBinding()]
param(
    [int]$DockerProbeTimeoutSeconds = 10,
    [int]$ContainerProbeTimeoutSeconds = 30,
    [int]$DockerStartTimeoutSeconds = 90,
    [int]$DockerHealthTimeoutSeconds = 120
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$localDbConnection = 'Server=(localdb)\MSSQLLocalDB;Database=AcmeLogistics;Trusted_Connection=True;TrustServerCertificate=True'

function Read-DotEnv {
    param([string]$Path)

    $values = @{}
    if (-not (Test-Path $Path)) {
        return $values
    }

    foreach ($line in Get-Content $Path) {
        $trimmed = $line.Trim()
        if ($trimmed.Length -eq 0 -or $trimmed.StartsWith('#')) {
            continue
        }

        $index = $trimmed.IndexOf('=')
        if ($index -lt 1) {
            continue
        }

        $key = $trimmed.Substring(0, $index).Trim()
        $value = $trimmed.Substring($index + 1).Trim()
        if ($value.Length -ge 2 -and $value.StartsWith('"') -and $value.EndsWith('"')) {
            $value = $value.Substring(1, $value.Length - 2)
        }

        $values[$key] = $value
    }

    return $values
}

function Invoke-Captured {
    param(
        [string]$FilePath,
        [string[]]$Arguments,
        [int]$TimeoutSeconds
    )

    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = $FilePath
    $startInfo.Arguments = ($Arguments | ForEach-Object {
        if ($_ -match '\s') { '"' + $_ + '"' } else { $_ }
    }) -join ' '
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true

    $process = [System.Diagnostics.Process]::Start($startInfo)
    $outTask = $process.StandardOutput.ReadToEndAsync()
    $errTask = $process.StandardError.ReadToEndAsync()

    $finished = $process.WaitForExit($TimeoutSeconds * 1000)
    if (-not $finished) {
        try { $process.Kill() } catch { }
        $process.WaitForExit()
    }

    $out = $outTask.Result
    $err = $errTask.Result
    $exitCode = $(if ($finished) { $process.ExitCode } else { -1 })
    $process.Dispose()

    if ($null -eq $out) { $out = '' }
    if ($null -eq $err) { $err = '' }

    [pscustomobject]@{
        TimedOut = -not $finished
        ExitCode = $exitCode
        Output   = ($out + $err).Trim()
    }
}

function Test-DockerEngine {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        return $false
    }

    $probe = Invoke-Captured -FilePath 'docker' -Arguments @('version', '--format', '{{.Server.Os}}') `
        -TimeoutSeconds $DockerProbeTimeoutSeconds

    if ($probe.TimedOut -or $probe.ExitCode -ne 0) {
        Write-Host "  docker probe failed: $($probe.Output)" -ForegroundColor DarkYellow
        return $false
    }

    $osType = $probe.Output.Trim()
    if ($osType -ne 'linux') {
        Write-Host "  docker engine reports '$osType' containers; SQL Server needs Linux containers" -ForegroundColor DarkYellow
        return $false
    }

    return $true
}

function Get-ContainerHealth {
    $inspect = Invoke-Captured -FilePath 'docker' `
        -Arguments @('inspect', '--format', '{{.State.Health.Status}}', 'acme-mssql') `
        -TimeoutSeconds 15

    if ($inspect.TimedOut -or $inspect.ExitCode -ne 0) {
        return $null
    }

    return $inspect.Output.Trim()
}

function Test-ContainerRuntime {
    # A reachable engine is not enough: on a broken WSL backend `docker info`
    # answers but every container start hangs. Prove that a throwaway container
    # can actually run before touching the SQL Server service.
    $null = Invoke-Captured -FilePath 'docker' -Arguments @('rm', '-f', 'acme-startup-probe') `
        -TimeoutSeconds 20

    $probe = Invoke-Captured -FilePath 'docker' `
        -Arguments @('run', '--rm', '--name', 'acme-startup-probe', 'hello-world') `
        -TimeoutSeconds $ContainerProbeTimeoutSeconds

    if ($probe.TimedOut) {
        $null = Invoke-Captured -FilePath 'docker' -Arguments @('rm', '-f', 'acme-startup-probe') `
            -TimeoutSeconds 20
        Write-Host "  a test container did not start within $ContainerProbeTimeoutSeconds seconds" -ForegroundColor DarkYellow
        return $false
    }

    if ($probe.ExitCode -ne 0) {
        Write-Host "  a test container failed: $($probe.Output)" -ForegroundColor DarkYellow
        return $false
    }

    return $true
}

function Wait-SqlServerHealth {
    param([int]$TimeoutSeconds)

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $inspect = Invoke-Captured -FilePath 'docker' `
            -Arguments @('inspect', '--format', '{{.State.Health.Status}}', 'acme-mssql') `
            -TimeoutSeconds 15

        if (-not $inspect.TimedOut -and $inspect.ExitCode -eq 0) {
            $status = $inspect.Output.Trim()
            if ($status -eq 'healthy') {
                return $true
            }
            if ($status -eq 'unhealthy') {
                return $false
            }
        }

        Start-Sleep -Seconds 5
    }

    return $false
}

function Start-DockerSqlServer {
    Write-Host '  starting docker compose service mssql' -ForegroundColor DarkGray

    $up = Invoke-Captured -FilePath 'docker' -Arguments @('compose', 'up', '-d', 'mssql') `
        -TimeoutSeconds $DockerStartTimeoutSeconds

    if ($up.TimedOut) {
        Write-Host "  docker compose did not return within $DockerStartTimeoutSeconds seconds" -ForegroundColor DarkYellow
        return $false
    }

    if ($up.ExitCode -ne 0) {
        Write-Host "  docker compose failed: $($up.Output)" -ForegroundColor DarkYellow
        return $false
    }

    Write-Host '  waiting for the SQL Server health check' -ForegroundColor DarkGray
    if (Wait-SqlServerHealth -TimeoutSeconds $DockerHealthTimeoutSeconds) {
        return $true
    }

    Write-Host '  SQL Server container did not become healthy' -ForegroundColor DarkYellow
    return $false
}

function Start-LocalDbSqlServer {
    if (-not (Get-Command sqllocaldb -ErrorAction SilentlyContinue)) {
        throw 'Neither a working Docker engine nor SQL Server LocalDB is available. Install Docker Desktop or SQL Server LocalDB.'
    }

    $info = Invoke-Captured -FilePath 'sqllocaldb' -Arguments @('info') -TimeoutSeconds 30
    if ($info.ExitCode -ne 0 -or $info.Output -notmatch 'MSSQLLocalDB') {
        $null = Invoke-Captured -FilePath 'sqllocaldb' -Arguments @('create', 'MSSQLLocalDB') -TimeoutSeconds 60
    }

    $start = Invoke-Captured -FilePath 'sqllocaldb' -Arguments @('start', 'MSSQLLocalDB') -TimeoutSeconds 60
    if ($start.ExitCode -ne 0) {
        throw "LocalDB could not start: $($start.Output)"
    }

    return $true
}

$envValues = Read-DotEnv -Path (Join-Path $root '.env')
foreach ($key in $envValues.Keys) {
    [Environment]::SetEnvironmentVariable($key, $envValues[$key], 'Process')
}

if (-not (Test-Path (Join-Path $root '.env'))) {
    Write-Host '  no .env found; copy .env.example to .env to configure secrets' -ForegroundColor DarkYellow
}

$apiUrl = $env:ASPNETCORE_URLS
if ([string]::IsNullOrWhiteSpace($apiUrl)) {
    $apiUrl = 'http://localhost:5080'
}
[Environment]::SetEnvironmentVariable('ASPNETCORE_URLS', $apiUrl, 'Process')

Write-Host ''
Write-Host 'Acme Logistics - starting API' -ForegroundColor Cyan
Write-Host '------------------------------' -ForegroundColor Cyan

$mode = $null
$connection = $null

if (Test-DockerEngine) {
    Write-Host '  docker engine: linux containers available' -ForegroundColor DarkGray
    $health = Get-ContainerHealth
    if ($health -eq 'healthy') {
        Write-Host '  acme-mssql is already healthy' -ForegroundColor DarkGray
        $mode = 'docker compose'
        $connection = $env:ConnectionStrings__Default
    }
    elseif (Test-ContainerRuntime) {
        if (Start-DockerSqlServer) {
            $mode = 'docker compose'
            $connection = $env:ConnectionStrings__Default
        }
        else {
            Write-Host '  falling back to SQL Server LocalDB' -ForegroundColor DarkYellow
        }
    }
    else {
        Write-Host '  docker cannot start containers on this machine' -ForegroundColor DarkYellow
        Write-Host '  falling back to SQL Server LocalDB' -ForegroundColor DarkYellow
    }
}
else {
    Write-Host '  docker engine: not usable on this machine' -ForegroundColor DarkYellow
    Write-Host '  falling back to SQL Server LocalDB' -ForegroundColor DarkYellow
}

if ($null -eq $mode) {
    $null = Start-LocalDbSqlServer
    $mode = 'SQL Server LocalDB'
    $connection = $localDbConnection
    [Environment]::SetEnvironmentVariable('ConnectionStrings__Default', $connection, 'Process')
}

Write-Host ''
Write-Host "  database : $mode" -ForegroundColor Green
Write-Host "  server   : $connection" -ForegroundColor DarkGray
Write-Host "  api      : $apiUrl" -ForegroundColor DarkGray
Write-Host '  the API applies the migration and seed on startup' -ForegroundColor DarkGray
Write-Host ''

$exitCode = 0
try {
    & dotnet run --project api --no-launch-profile --urls $apiUrl
    $exitCode = $LASTEXITCODE
}
finally {
    Write-Host ''
    Write-Host "API stopped (database: $mode)." -ForegroundColor Cyan
}

exit $exitCode
