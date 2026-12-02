param(
    [switch]$IncludeDemoSeed
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$databaseUrl = $env:DATABASE_URL

if (-not $databaseUrl) {
    $backendEnv = Join-Path $repoRoot "backend\.env"
    if (Test-Path -LiteralPath $backendEnv) {
        $urlLine = Get-Content -LiteralPath $backendEnv |
            Where-Object { $_ -match '^DATABASE_URL=' } |
            Select-Object -First 1
        if ($urlLine) {
            $databaseUrl = $urlLine.Substring("DATABASE_URL=".Length).Trim()
        }
    }
}

if (-not $databaseUrl) {
    throw "Set DATABASE_URL or add it to backend/.env before applying the local schema."
}

$psql = (Get-Command psql.exe -ErrorAction SilentlyContinue).Source
if (-not $psql) {
    $psql = Get-ChildItem -Path "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending |
        Select-Object -First 1 -ExpandProperty FullName
}
if (-not $psql) {
    throw "psql was not found. Install PostgreSQL command-line tools and add psql.exe to PATH."
}

# psql does not understand SQLAlchemy's driver-qualified URL scheme.
$psqlUrl = $databaseUrl -replace '^postgresql\+psycopg://', 'postgresql://'
$migrationNames = @("001_schema.sql", "002_ai_support.sql")
if ($IncludeDemoSeed) {
    $migrationNames += "003_demo_seed.sql"
}
$migrationNames += @("004_pilot_security.sql", "005_course_assessments.sql", "006_tutor_citations.sql", "007_admin_tools.sql", "008_reviews_mentoring_certificates.sql")

foreach ($name in $migrationNames) {
    $file = Join-Path $repoRoot "sql\$name"
    Write-Host "Applying $name"
    & $psql $psqlUrl "-v" "ON_ERROR_STOP=1" "-f" $file
    if ($LASTEXITCODE -ne 0) {
        throw "Migration $name failed with exit code $LASTEXITCODE."
    }
}
