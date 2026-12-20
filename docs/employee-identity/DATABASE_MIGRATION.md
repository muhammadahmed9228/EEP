# Database migration

The migration adds one partial unique index, `unique_attendance_identity`, for string values of `users.attendanceIdentityEmail`. It does not backfill employee data, regenerate IDs, change account access, or invalidate sessions. Old records with a matching company login continue to resolve through the legacy binding rule. HR confirms those bindings before a login address change. Managed records created after activation require their own reviewed binding.

Set `EEP_IDENTITY_MIGRATION_URI` securely in the migration process. Run the dry run against a staging copy first.

```powershell
node backend/scripts/employee-identity-migration.cjs dry-run
```

Review aggregate duplicate and normalization counts. For any nonzero counts, an authorized DBA should compare the underlying protected records inside MongoDB, verify ownership with HR, and retain contested Attendance history until resolved. The tool deliberately emits counts only and does not automatically reconcile two employees.

Keep identity writers disabled and take a backup before applying. Confirm the intended database and use `EEP_IDENTITY_MIGRATION_CONFIRM=reviewed` in the migration process. Then run `node backend/scripts/employee-identity-migration.cjs apply`. An identical rerun is idempotent. MongoDB replica-set transactions are required for reviewed mutations. Run a dry run again and confirm `indexExists` is true. Do not enable identity review until the index is installed.

After disabling the feature on all app instances, `node backend/scripts/employee-identity-migration.cjs rollback` removes only the added index. Normally retain it during application rollback because it protects existing reviewed bindings. Application rollback does not undo login replacements, approved access, exclusions or employee creation. Those need an audited HR decision. This change was tested on an isolated replica set and no production migration was executed.
