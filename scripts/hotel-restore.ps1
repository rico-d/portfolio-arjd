param(
  [Parameter(Mandatory=$true)][string]$DumpFile,
  [string]$DatabaseUrl = $env:HOTEL_DATABASE_URL
)

if (-not $DatabaseUrl) { throw 'HOTEL_DATABASE_URL is required.' }
if (-not (Test-Path $DumpFile)) { throw "Dump file not found: $DumpFile" }
pg_restore --clean --if-exists --dbname=$DatabaseUrl --no-owner --no-privileges $DumpFile
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }
