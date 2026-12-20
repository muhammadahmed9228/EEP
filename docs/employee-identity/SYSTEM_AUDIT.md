# System audit

EEP's MongoDB `User._id` already anchors goal plans, JWT subjects, employee lookups, Attendance operation ownership and audit targets. `employeeId` is an optional HR reference. The rollout keeps both. Current WES reads the monthly goal plan and resolves Asana through the employee's GID. Its scoring remains independent of Attendance.

Before this change, `User.email` served as both a login address and a default Attendance identity. Asana bulk sync could overwrite it, mark employees active and mark missing GIDs unlinked. Google already checked verified email and existing employee status. Employee creation and CSV validation already accepted personal emails. The optional Asana domain filter and default guest exclusion were separate rules. The Attendance reader and management service both used the company domain because the current integration is keyed by approved emails. This restriction is now centralized in the Attendance binding resolver. Work email wording on login was also misleading.

Password setup uses a one-time invite link and the existing hash/expiry mechanism. Google links a verified, authoritative mailbox to a provider subject. Roles and employment status remain EEP fields. Asana workspace account classification is external metadata. The diagnostic and root cause are in [ASANA_SYNC_ROOT_CAUSE.md](ASANA_SYNC_ROOT_CAUSE.md).

The employee directory, Asana task snapshots, WES, Attendance read caches and route splitting remain in use. Identity mutations clear shared read caches. Authentication and management lookups read current state on each request. A separate [contract](ATTENDANCE_INTEGRATION_CONTRACT.md) describes the future Attendance work.
\r\n## Implementation file inventory\r\n\r\n- `backend/.env.example`
- `backend/scripts/asana-identity-diagnostic.cjs`
- `backend/scripts/employee-identity-browser.cjs`
- `backend/scripts/employee-identity-migration.cjs`
- `backend/src/integrations/asana/asana.client.js`
- `backend/src/middlewares/auth.middleware.js`
- `backend/src/modules/asanaStats/asanaUserExplorer.service.js`
- `backend/src/modules/attendance/attendance.service.js`
- `backend/src/modules/attendanceAccess/attendanceAccess.routes.js`
- `backend/src/modules/attendanceAccess/attendanceAccess.service.js`
- `backend/src/modules/auth/auth.controller.js`
- `backend/src/modules/auth/auth.service.js`
- `backend/src/modules/employees/employee.asanaSync.service.js`
- `backend/src/modules/employees/employee.controller.js`
- `backend/src/modules/employees/employee.identity.js`
- `backend/src/modules/employees/employee.identity.service.js`
- `backend/src/modules/employees/employee.import.service.js`
- `backend/src/modules/employees/employee.management.service.js`
- `backend/src/modules/employees/employee.routes.js`
- `backend/src/modules/employees/employee.service.js`
- `backend/src/modules/users/user.model.js`
- `backend/test/asanaSync.test.js`
- `backend/test/attendanceIntegration.test.js`
- `backend/test/employeeIdentity.test.js`
- `frontend/src/features/attendance/pages/AttendancePage.jsx`
- `frontend/src/features/auth/pages/LoginPage.jsx`
- `frontend/src/features/employees/components/AsanaSyncPanel.jsx`
- `frontend/src/features/employees/components/AttendanceAccess.jsx`
- `frontend/src/features/employees/components/EmployeeIdentity.jsx`
- `frontend/src/features/employees/pages/EmployeeProfilePage.jsx`
