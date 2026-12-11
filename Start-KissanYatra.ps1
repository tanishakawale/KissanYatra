[CmdletBinding()]
param(
    [string]$Python,
    [switch]$UseExistingEnvironment,
    [switch]$WithDiseaseModel,
    [switch]$SeedMarket,
    [switch]$RefreshMarket
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$ai = Join-Path $root 'SmartFarm_Project/ai'
$mobile = Join-Path $root 'mobile'
$venv = Join-Path $root '.venv'
$runner = Join-Path $venv 'Scripts/python.exe'
$anaconda = Join-Path $env:USERPROFILE 'anaconda3/python.exe'
$requirements = if ($WithDiseaseModel) { 'requirements-disease.txt' } else { 'requirements.txt' }
$requirementsPath = Join-Path $ai $requirements
$stamp = Join-Path $venv ($requirements + '.installed')
$requirementsHash = (Get-FileHash -LiteralPath $requirementsPath).Hash + (Get-FileHash -LiteralPath (Join-Path $ai 'requirements.txt')).Hash
$installed = (Test-Path -LiteralPath $runner) -and (Test-Path -LiteralPath $stamp) -and
    ((Get-Content -LiteralPath $stamp -Raw).Trim() -eq $requirementsHash)
$preparedPaths = @()
$localRuntime = Join-Path $root '.runtime'
$diseaseRuntime = Join-Path $root '.runtime-tensorflow'
$diseaseLibraries = Join-Path $root '.runtime-tf'

if ($UseExistingEnvironment) {
    if (-not $Python) { throw '-UseExistingEnvironment requires -Python to identify the interpreter.' }
    $runner = $Python
} elseif (-not $Python -and -not $installed -and
        (Test-Path -LiteralPath $anaconda) -and (Test-Path -LiteralPath (Join-Path $localRuntime 'fastapi/__init__.py')) -and
        (-not $WithDiseaseModel -or ((Test-Path -LiteralPath (Join-Path $diseaseRuntime 'tensorflow/__init__.py')) -and
            (Test-Path -LiteralPath (Join-Path $diseaseLibraries 'keras/__init__.py'))))) {
    $runner = $anaconda
    $preparedPaths = @($localRuntime)
    if ($WithDiseaseModel) {
        $preparedPaths = @($diseaseRuntime, $diseaseLibraries, $localRuntime)
    }
    Write-Host 'Using the Python dependencies already prepared in this workspace.'
} elseif (-not $installed) {
    if (-not (Test-Path -LiteralPath $runner)) {
        if ($Python) {
            & $Python -m venv --without-pip $venv
        } elseif (Test-Path -LiteralPath $anaconda) {
            & $anaconda -m venv --without-pip $venv
        } else {
            py -3.13 -m venv --without-pip $venv
        }
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the Python 3.13 environment. Check the available disk space and Python installation.' }
    }

    & $runner -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('pip') else 1)"
    if ($LASTEXITCODE -ne 0) {
        & $runner -m ensurepip --upgrade --default-pip
        if ($LASTEXITCODE -ne 0) { throw 'Could not install pip in .venv. Free disk space and run the same command to resume setup.' }
    }
    & $runner -m pip install --no-cache-dir -r $requirementsPath
    if ($LASTEXITCODE -ne 0) { throw 'Python dependency installation failed.' }
    Set-Content -LiteralPath $stamp -Value $requirementsHash
}

$originalPythonPath = $env:PYTHONPATH
try {
    if ($preparedPaths.Count) {
        $env:PYTHONPATH = ($preparedPaths + @($originalPythonPath) | Where-Object { $_ }) -join [IO.Path]::PathSeparator
    }

    Push-Location $ai
    try {
        if ($SeedMarket) {
            $dataDir = Join-Path $ai '.data'
            New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
            $archive = Join-Path $dataDir 'agmarknet-2026.parquet'
            if (-not (Test-Path -LiteralPath $archive)) {
                $download = 'https://huggingface.co/datasets/DHIVAKARNAIDUSUNKARI/mandi-india-daily-prices-2001-2026/resolve/main/data/mandi_daily_by_year/mandi_daily_2026.parquet'
                $partial = $archive + '.partial'
                Invoke-WebRequest -Uri $download -TimeoutSec 60 -OutFile $partial
                Move-Item -LiteralPath $partial -Destination $archive
            }
            & $runner refresh_market.py --parquet $archive --since 2026-01-01
            if ($LASTEXITCODE -ne 0) { Write-Warning 'Historical market import failed.' }
        }
        if ($RefreshMarket) {
            & $runner refresh_market.py
            if ($LASTEXITCODE -ne 0) { Write-Warning 'Market refresh failed. Earlier records remain available.' }
        }
    } finally {
        Pop-Location
    }

    $backend = Start-Process -FilePath $runner -ArgumentList '-m','uvicorn','api.main:app','--host','127.0.0.1','--port','8000' `
        -WorkingDirectory $ai -WindowStyle Hidden -PassThru
    try {
        $healthy = $false
        for ($i = 0; $i -lt 45; $i++) {
            if ($backend.HasExited) { throw 'The backend stopped before startup. Check port 8000 and the Python environment.' }
            try {
                $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/health' -TimeoutSec 2
                if ($health.status -eq 'healthy') { $healthy = $true; break }
            } catch {
                Start-Sleep -Seconds 1
            }
        }
        if (-not $healthy) { throw 'FastAPI startup timed out.' }
        Push-Location $mobile
        try {
            if (-not (Test-Path -LiteralPath 'node_modules/expo/bin/cli')) {
                npm.cmd ci
                if ($LASTEXITCODE -ne 0) { throw 'Expo dependency installation failed.' }
            }
            node node_modules/expo/bin/cli start --web --localhost --port 8081
        } finally {
            Pop-Location
        }
    } finally {
        if (-not $backend.HasExited) { Stop-Process -Id $backend.Id }
    }
} finally {
    $env:PYTHONPATH = $originalPythonPath
}
