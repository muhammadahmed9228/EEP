# Employee identity architecture

| Field | Meaning |
| --- | --- |
| `User._id`, `employeeId` | Stable internal employee key and existing optional HR reference |
| `email` | Normalized, unique EEP login email |
| `companyEmail`, `personalEmail` | Optional contacts shown to authorized People managers |
| `asanaUserGid`, `asanaWorkspaceGid`, `asanaEmail` | Stable Asana account and workspace, plus the last reviewed Asana email |
| `attendanceIdentityEmail`, `attendanceIdentityReviewedAt` | Reserved Attendance email and date HR explicitly reviewed it |
| `attendanceIdentityReviewRequired`, `identityManaged` | Legacy reconciliation flag and marker controlling implicit legacy binding |
| `eepAccessApproved` | Portal authorization. Existing records inherit approval. Reviewed Asana creation explicitly withholds it |
| `googleSub`, `loginEmailVerifiedAt` | Provider ownership and recorded authoritative Google verification |
| `pendingLoginEmail`, `pendingLoginExpiresAt` | HR-reviewed candidate email and 24-hour verification deadline |
| `identityRevision` | Compare-and-set revision for identity changes |
| `role`, `status`, department and name | Existing portal role, employment state and HR fields |

`User.email`, `employeeId`, `googleSub` and `asanaUserGid` retain their existing unique indexes. The migration adds a partial unique index on stored Attendance bindings. Company, personal and Asana email are advisory contact metadata. Asana email hints collect all matches and highlight ambiguity. A GID never silently moves between employees. Name is available for display and search only. Pending login collisions fail closed at confirmation. The unique login index arbitrates concurrent ownership changes.

Identity changes and Asana application mutations write audit events in the same MongoDB transaction. Asana exclusions are retained by workspace and GID. Review previews are in memory, bound to the reviewer and workspace, and expire after ten minutes. Use a fresh preview after a service restart or if another instance handles the apply request. Full identity DTOs use no-store responses and never include credential hashes.
