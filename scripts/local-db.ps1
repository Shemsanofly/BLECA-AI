param(
    [switch]$IncludeDemoSeed,
    [switch]$Status
)

# Applies pending database migrations with the backend's migration runner
# (python -m app.migrate), the same tool hosted deployments run on start-up.
# It records what has been applied in the schema_migrations table, so it is safe
# to run again at any time; databases set up earlier are recognised automatically.

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repoRoot "backend"

$python = Join-Path $backend ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $python)) {
    $python = (Get-Command py.exe -ErrorAction SilentlyContinue).Source
}
if (-not $python) {
    throw "Python was not found. Create backend\.venv and install backend\requirements.txt first (see DEPLOY.md)."
}

$arguments = @("-m", "app.migrate")
if ($IncludeDemoSeed) { $arguments += "--include-demo-seed" }
if ($Status) { $arguments += "--status" }

# The runner reads DATABASE_URL from the environment or backend\.env.
Push-Location $backend
try {
    & $python @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Migrations did not complete (exit code $LASTEXITCODE)."
    }
}
finally {
    Pop-Location
}
