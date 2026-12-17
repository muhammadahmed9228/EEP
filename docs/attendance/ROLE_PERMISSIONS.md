# Attendance role permissions

| Operation | Employee | Admin / HR | Superadmin / CEO |
| --- | --- | --- | --- |
| Own attendance and monthly summary | Yes | Yes | Yes |
| Another EEP user's attendance | No | Yes | Yes |
| Company daily roster and overview | No | Yes | Yes |
| Historical reporting and CSV export | No | Yes | Yes |
| Inactive employee history | No | Yes | Yes |
| Create/edit attendance or decide local corrections | No | No | No |

The backend authenticates every attendance request and checks role middleware for all non-self endpoints. The self endpoint ignores any attempted employee identity parameter and resolves the current session user. Employee endpoints for other users resolve a MongoDB User ID to the canonical email, rather than accepting an arbitrary email. No reporting-line restriction exists beyond the EEP admin/CEO roles. No-record and invalid-domain states are distinct and are not absence determinations.
