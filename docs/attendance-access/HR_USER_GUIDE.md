# Attendance access v2 HR guide

The new Attendance Access workspace shows the EEP employee ID, reviewed association, authorized email, email type and actual external access state. Review and confirm every mapping, authorization, lifecycle change and replacement. [Step-by-step reconciliation guide](../employee-identity/RECONCILIATION_GUIDE.md)

History and retry controls use EEP's durable requests. Retry the same uncertain operation after a timeout. A stale version needs refresh and a new review. Never release or reassign a retired or pending address. Unmapped records remain identity exceptions, while failed external reads produce explicit unavailable states. Company and personal mailboxes follow the same reviewed approval process once upstream Gmail capability is enabled.
