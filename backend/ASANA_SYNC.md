Asana employee sync uses ASANA_WORKSPACE_GID only.

Optional backend environment setting:

    ASANA_SYNC_EMAIL_DOMAIN=9xero.com

Leave unset to accept all domains. Exact domain matching is case-insensitive.
Guest inclusion follows the existing UI checkbox. Domain/guest exclusions do not
deactivate existing portal accounts.

Both sync endpoints reconcile the configured workspace. Existing schema names
remain asanaUserGid, role, status, asanaLastSyncedAt. New fields are
asanaWorkspaceGid and asanaSyncStatus (Linked/Unlinked).

Asana is_active means current membership and includes pending invitations.
This is not a recent-login/activity check.

Unlinked users retain their GID and portal access, allowing stable reactivation.
Legacy linked records without a workspace marker are adopted when their GID is
present in the complete workspace snapshot. Already-removed legacy users cannot
be safely attributed to a workspace and need manual review once.

No database writes occur until all membership pages are retrieved. Writes and
the aggregate EMPLOYEES_IMPORTED audit entry use the existing Mongo transaction.
Validation conflicts are returned in errors; database failures roll back the sync.
