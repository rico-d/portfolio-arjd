param(
  [string]$OutputDir = (Join-Path $PSScriptRoot '..\backups'),
  [string]$DatabaseUrl = $env:HOTEL_DATABASE_URL
)

if (-not $DatabaseUrl) { throw 'HOTEL_DATABASE_URL is required.' }
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$output = Join-Path $OutputDir "hotel-$stamp.dump"
pg_dump --format=custom --dbname=$DatabaseUrl --file=$output
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }
Write-Output $output
