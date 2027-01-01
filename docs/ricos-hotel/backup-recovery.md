# Rico's Hotel Backup and Recovery

## Objectives

- Recovery point objective: 24 hours or better
- Recovery time objective: 4 hours or better
- Backups must be encrypted at rest and excluded from source control

## Backup

PowerShell:

```powershell
$env:HOTEL_DATABASE_URL = "postgresql://..."
.\scripts\hotel-backup.ps1
```

The script creates a timestamped PostgreSQL custom-format dump under `backups/`.
Run it daily and copy the dump to encrypted off-site storage.

## Restore

```powershell
$env:HOTEL_DATABASE_URL = "postgresql://..."
.\scripts\hotel-restore.ps1 -DumpFile "C:\path\hotel-20270101-120000.dump"
```

Restore into a non-production database first, verify hotel booking counts,
inventory totals, migration state and payment reconciliation, then switch traffic.

## Tested restore requirement

Run this drill before launch and record real results: create a throwaway database,
apply migrations, seed data, restore a known dump, compare row counts and run
the hotel smoke tests. This repository does not claim a restore was tested without
a real recorded environment and output.
