# 9Xero People — Product Design Implementation & QA

Implementation date: 17 December 2026. Workspace: `D:\EEP2`.

## 1. Design direction

The product now uses an ink, yellow, and neutral visual language, with a compact navigation rail, quieter surfaces, smaller headings, operational tables, and selective emphasis. Company operations and individual performance have distinct dashboard sections. Existing routes and deep links remain available.

No official logo or licensed font files were present in the inspected frontend assets. The yellow `9X` monogram is a text treatment, not an assertion that an official logo was supplied. `#FFD600` follows the requested proposed direction and still needs brand-owner confirmation. Typography prefers locally available Inter or Geist and falls back to the operating system font. No external font request or new dependency was introduced.

The backend application, database schemas, environment files, authentication rules, attendance clients, and WES calculation were not changed. One backend test was added for a frontend presentation calculation. No deployment or production employee operation was performed.

## 2. Implemented design foundation

| Area | Implementation |
| --- | --- |
| Tokens | `frontend/src/index.css`: ink `#141414`, brand `#FFD600`, canvas `#F7F8FA`, white surface, secondary text `#667085`, border `#E4E7EC`; shared spacing, radii, typography, focus and motion behavior |
| Typography | 28px workspace page titles, 26px on mobile, 14px body, 13px table cells, smaller supporting labels, tabular table numerals |
| Shared primitives | `shared/components/DesignSystem.jsx`: Button, PageHeader, EmptyState, Skeleton; the latter two are available for continued consolidation, rather than replacements for every existing feature state |
| Common styles | `ui-button`, `ui-button-primary`, `ui-field`, `ui-panel`, `ui-eyebrow`, `metric-strip`, workspace and authentication layouts |
| Contextual menus | `shared/components/ActionMenu.jsx`: portal positioning, outside dismissal, keyboard arrows, Escape, named triggers, disabled and destructive items |
| Dialogs and drawer | `shared/components/Modal.jsx`: native dialog semantics, focus containment, Escape handling, labelled title, backdrop dismissal, optional left-edge mobile drawer |
| Pagination | `shared/components/Pagination.jsx`: compact count and navigation controls; existing feature-specific page-size controls retained |
| Avatars | Existing `EmployeeAvatar` reused in the shell, directory, employee details and approval queue; initials/image-error fallback retained |
| Existing components | Existing attendance calendars, status indicators, filters, forms, loaders, alerts, toasts and progress displays retained with shared tokens; not every component was rewritten into a new abstraction |

## 3. Application shell

`frontend/src/layouts/DashboardLayout.jsx` now provides:

- Workspace, Performance and Administration navigation groups.
- A 224px desktop sidebar, collapsing to 72px with a persisted local preference.
- Route-specific active states and text labels when expanded; accessible labels/tooltips when collapsed.
- A compact contextual header, account menu and skip-to-content link.
- Profile, password/security and sign-out actions using the existing routes and authentication thunk.
- A mobile left-edge navigation drawer using the shared dialog component.
- Existing employee/admin/superadmin navigation restrictions.

No decorative global search, notifications or nonfunctional command palette was added.

## 4. Page-by-page implementation

| Page/workflow | Result |
| --- | --- |
| Overview — employee | Existing personal attendance, goal, WES and task sources retained. Individual priorities and deep links remain; the four personal metrics fit a desktop row. Missing data stays unavailable rather than becoming a fabricated zero. |
| Overview — HR/CEO | Company attendance appears in its own metric strip, with an explicit active-roster/no-record explanation. A real pending-plan queue uses existing `GET /goal-plans`. People operations links to the existing management workspace. Individual metrics remain clearly labelled for the selected employee. |
| People | Directory, Attendance Access and Audit History remain discoverable. CSV import and Asana sync move into People tools. Add Employee remains a primary action. Existing filters, pagination and protected-account checks remain. |
| Directory rows | Avatar/name/email treatment and contextual invitation/reset, edit, activation and detail actions replace the long action cluster. Existing per-row permission predicates and busy states are preserved. |
| Employee details | Reliable avatar fallback; Asana GID moves into Advanced integration details. Existing detail routes, editing restrictions and integrations remain. A proper page heading was added. |
| Attendance Access | Six large cards become a compact summary. Contextual row menus preserve authorization/deactivation/revocation/history actions and existing confirmation flows. Eligibility, verification, version checks, idempotency, bulk previews/results, row loading and filtered history behavior are retained. |
| Attendance | Existing daily workspace, date navigation, Today, filters, employee detail, reporting, CSV, calendar and historical records remain. Summary metrics use the shared strip. The external system remains authoritative and attendance remains read-only. |
| Goal library | Existing table and template dialogs remain; view, edit, archive/reactivate and delete are grouped into contextual menus. Permission and archived-state rules are retained. |
| Select goals | Visible stages describe period, selection, weights and review/submission. Existing form selection, live weight feedback, monthly/quarterly rules, validation and resubmission remain. This is a guided single-page form, not a new multi-screen wizard. |
| My goals/progress | Existing goal targets, weights, progress, notes, review status and update workflow remain. Plan-card summary is now explicitly weighted reported progress. |
| Goal approvals | Expanded cards become a compact queue with employee, department/email, period, type, status, submission date and review action. Pending is the default; all-state and period/type filters remain available. Approved/rejected plans link to details. |
| Goal review | Existing approval/rejection dialog now exposes total weight, weighted reported progress, individual progress, employee notes, latest review feedback when present, and the full plan link. Mandatory rejection feedback remains enforced. No nonexistent full revision history is invented. |
| Plan details | Existing review and progress actions remain, with an explicit page heading and shared modal behavior. |
| Task Performance | User-facing heading/navigation replaces Asana Stats with Task Performance. Asana remains identified as the source. Existing selectors, filters, search, table, links, punctuality rules and undated tasks remain. Summary uses the shared compact strip. |
| WES | Compact score/unavailable presentation, readable provisional label, actual unavailable reason and contextual next steps. Existing contribution/goal breakdown remains. Independently available Asana summary can be shown even when WES cannot be calculated, explicitly distinguished from a WES contribution. |
| My profile | Existing employee identity, information, avatar and editing restrictions retained. Account menu security link opens the existing password dialog through `?security=1`. |
| Settings | Decorative integration gradient removed; links to integration settings, profile and password/security are functional. Existing connection controls and role restrictions remain. |
| Login/set password | Shared two-column desktop identity/form layout, simpler mobile form layout, yellow primary actions and keyboard focus treatment. Existing email/password, Google and password-token handling retained. Login autocomplete supplied. |
| Unauthorized | Existing recovery route retained with shared button styling. |

## 5. Confirmed data discrepancies and resolution

### WES reporting versus Task Performance

Confirmed cause: `backend/src/modules/wes/wes.service.js`, `getWes()`, returns before retrieving Asana when there is no approved monthly plan. That response contains an unavailable reason and no `asanaSummary`. The old UI described that missing summary as no monthly tasks, even when Task Performance independently had tasks.

Resolution: WES now says that Asana was not evaluated for this WES report. `WesPage.jsx` uses the existing authorized Asana statistics service to obtain an independent monthly summary when the WES response lacks one. Its errors are displayed separately. The independent summary is labelled and does not supply a WES score or alter the server's 50/50 formula. Attendance is not included in WES.

### Goal progress presentation

Confirmed cause: `GoalPlanCard.jsx` previously used a simple average of reported progress, despite each goal having a weight. Example: progress 20/100 with weights 80/20 should display 36%, not a simple average of 60%.

Resolution: `shared/utils/performance.js`, `weightedReportedProgress()`, uses the existing weighted presentation formula. Both the plan card and review summary use it. A regression test verifies the unequal-weight case and an empty plan. Goal selection, approval rules and stored values are unchanged.

### Dashboard scope and missing attendance

Company attendance is explicitly separate from individual performance. No-record counts remain no-record counts. No absence policy, invented historical trend or fake comparison was introduced. Existing independent source error states remain; an attendance API failure is not turned into zero attendance.

## 6. Regression, responsive and accessibility verification

All browser fixtures used synthetic staff and records served from a local isolated Express fixture. They did not connect to the real attendance service or mutate production accounts. The fixtures are QA-only and are not part of the application bundle.

| Verification | Result |
| --- | --- |
| Backend `npm test`, run inside `backend` | 56 passed, 0 failed, 0 skipped. Includes existing integration/configuration, middleware authorization, retired attendance writes, identity safety, pagination, CSV, employee lifecycle and audit checks, plus weighted presentation regression. |
| Frontend source lint | `node node_modules/oxlint/bin/oxlint src` exits 0 without diagnostics. |
| Configured frontend `npm run lint` | Exits 0. It also scans an existing generated `frontend/dist` bundle and emits generated-code warnings. Source-only lint is clean. |
| Production build | Current frontend source builds successfully through Vite (2,290 modules); output written to a temporary directory. Approximate JS bundle 685kB / 190kB gzip; existing >500kB chunk-size warning remains. |
| Browser route coverage | 32 role/route combinations for Employee, HR (`admin`) and CEO (`superadmin`), plus login, set-password and unauthorized pages. No captured `Runtime.exceptionThrown` events. |
| Viewports | Role-specific routes checked at 1920, 1440, 1280, 1024, 768 and 390px. No document-level horizontal overflow observed. Scrollable data-table regions remain intentional. |
| Initial short-interval matrix | 206 observations. Three CEO tablet captures lacked a heading at a 400ms capture interval. Dedicated 1,500ms rechecks rendered all three headings and confirmed no overflow; raw initial observations are retained. |
| Keyboard/interaction checks | Review dialog opening/focus/Escape, account menu opening/Escape, left-edge mobile drawer/focus/Escape with focus restored to its focused trigger, rejection feedback validation, People tools and CSV/create dialog entry points. See raw final results for individual assertions. |
| Final focused regression pass | 51 route, viewport and interaction observations; no failed assertions and no captured runtime exceptions. Tablet/drawer rechecks also pass. |

Evidence files: [expanded matrix](screenshots/qa-results.json), [tablet and drawer rechecks](screenshots/targeted-qa-results.json), [final route and interaction checks](screenshots/final-qa-results.json).

The review-comment textarea now has an associated label and conditional required semantics. Native modal dialogs contain keyboard focus; controls have visible focus rings; reduced-motion preferences are respected. Yellow primary actions use dark text. These checks do not constitute WCAG 2.2 AA certification. Full screen-reader testing, a systematic contrast audit, zoom/reflow beyond tested viewports, cross-browser testing and every destructive operation were not exhaustively exercised.

Production Google sign-in, external connection recovery and real writes were deliberately not executed. Existing backend authorization tests complement the UI fixture checks; the fixtures themselves do not prove production authentication.

## 7. Screenshots

All images use synthetic identities and attendance records. No employee personal data or credentials appear in them.

| View | Evidence |
| --- | --- |
| Desktop baseline | [Before](screenshots/dashboard-before.png) |
| Desktop redesigned overview | [After](screenshots/dashboard.png) |
| Mobile baseline | [Before, 500px Chrome window](screenshots/mobile-before.png) |
| Mobile redesigned overview | [After, 390px emulated viewport](screenshots/mobile.png) |
| Mobile navigation | [Drawer](screenshots/mobile-navigation.png) |
| People | [Directory](screenshots/employees.png) |
| Goal approvals | [Queue](screenshots/goals-approvals.png) |
| Goal review | [Review and feedback validation](screenshots/goal-review.png) |
| WES | [Unavailable assessment with next steps](screenshots/wes.png) |
| Authentication | [Mobile sign-in](screenshots/login-mobile.png) |

Baselines were captured from the preserved pre-redesign build using the synthetic fixture. Mobile before/after sizes differ and are representative responsive comparisons, not pixel-diff assertions. Fixture Google credentials are dummy values, so screenshots are not evidence of a live Google identity-provider round trip.

## 8. Modified and added files

Paths below are relative to `D:\EEP2`. Existing business services, reducers and route definitions were retained.

```text
frontend/src/index.css
frontend/src/layouts/DashboardLayout.jsx
frontend/src/shared/components/ActionMenu.jsx                  (new)
frontend/src/shared/components/DesignSystem.jsx                (new)
frontend/src/shared/components/Modal.jsx
frontend/src/shared/components/Pagination.jsx
frontend/src/shared/utils/performance.js                       (new)
frontend/src/features/dashboard/pages/DashboardPage.jsx
frontend/src/features/dashboard/components/ManagementOverview.jsx (new)
frontend/src/features/employees/pages/EmployeesPage.jsx
frontend/src/features/employees/pages/EmployeeProfilePage.jsx
frontend/src/features/employees/pages/MyProfilePage.jsx
frontend/src/features/employees/components/EmployeeTable.jsx
frontend/src/features/employees/components/EmployeeDetails.jsx
frontend/src/features/employees/components/AttendanceAccess.jsx
frontend/src/features/attendance/components/AttendanceSummaryCards.jsx
frontend/src/features/goals/components/GoalTable.jsx
frontend/src/features/goals/components/GoalPlanCard.jsx
frontend/src/features/goals/components/GoalApprovalDialog.jsx
frontend/src/features/goals/pages/SelectGoalsPage.jsx
frontend/src/features/goals/pages/GoalApprovalsPage.jsx
frontend/src/features/goals/pages/GoalPlanDetailsPage.jsx
frontend/src/features/asanaStats/pages/AsanaStatsPage.jsx
frontend/src/features/asanaStats/components/AsanaSummaryCards.jsx
frontend/src/features/wes/pages/WesPage.jsx
frontend/src/features/wes/components/WesScoreCard.jsx
frontend/src/features/wes/components/WesBreakdownCards.jsx
frontend/src/features/wes/components/WesAsanaSummary.jsx
frontend/src/features/settings/pages/SettingsPage.jsx
frontend/src/features/auth/pages/LoginPage.jsx
frontend/src/features/auth/pages/SetPasswordPage.jsx
frontend/src/features/auth/pages/UnauthorizedPage.jsx
backend/test/performancePresentation.test.js                   (new)
docs/product-design/IMPLEMENTATION_REPORT.md                   (new)
docs/product-design/screenshots/*                              (new evidence)
```

## 9. Remaining limitations

- Brand-owner confirmation and official logo/font assets are still needed.
- Existing feature-specific controls and some status colors remain; shared tokens provide consistency, but this is not a complete replacement of every historical component with a new primitive.
- Goal selection remains one guided form. Only the latest existing review feedback is displayed; no historical review model or endpoint was invented.
- WES's independent task summary introduces an additional authorized read when the WES response lacks that summary. It does not change scoring or make failed reads into zero metrics.
- The management dashboard approval queue loads on mount. Reload the dashboard to refresh that queue after an approval in another tab; the main dashboard refresh continues to refresh its existing metric sources.
- Existing directory-loading limits and integration availability remain subject to each feature's existing implementation. This redesign does not certify external service production uptime or resolve unrelated historical data.
- The bundle-size warning and generated-output lint noise remain. No dependency or application architecture change was made merely to silence them.
- Browser automation covered route rendering, viewports and selected high-value interactions. It does not establish exhaustive end-to-end coverage of every edit, bulk operation, CSV download or external integration.

## 10. Local preview and restart

Use the existing configured environment files. Do not copy API keys into frontend environment variables.

Frontend terminal:

```powershell
cd D:\EEP2\frontend
npm run dev
```

Open the local URL printed by Vite. An already running Vite session should apply the source changes through hot reload; reload the browser if necessary. Do not open the QA screenshot fixture as the real application.

No backend implementation restart is required for this frontend redesign. If the EEP backend is stopped, start it separately using the existing environment:

```powershell
cd D:\EEP2\backend
npm run dev
```

Use `npm test` from `backend`, and `npm run lint` / `npm run build` from `frontend` for normal local verification. A production build alone does not deploy anything. No push, deployment, migration, dependency installation or change to the separate 9Xero Attendance project was performed.
