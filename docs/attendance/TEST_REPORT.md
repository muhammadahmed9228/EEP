# Attendance integration test report

Verification date: 15 December 2026, Asia/Karachi. Authorized production requests were read-only. No attendance records or employee approvals were changed, no OTPs sent, and no credentials printed.

## Production read-only API

All five endpoints (today, daily, history, monthly, summary) returned HTTP 200. Response envelopes and observed types are documented in API_DOCUMENTATION.md. An existing matched employee's live individual adapter, company daily adapter and history client completed successfully. One populated monthly sample had four records; history returned the same number across four distinct one-record pages. All four sampled completed durations agreed with the API's clock values within one minute, and their summed minutes matched the returned summary. This does not establish the calculation rules for breaks, overnight shifts or all records.

Live check-in and checkout values were 24-hour local Asia/Karachi strings, so formatAttendance.js now formats those wall-clock values without applying an additional timezone shift. ISO instants are still formatted using Asia/Karachi. Yes/No late and early values were observed. No nullable or currently checked-in sample was available. Daily pagination had only one record; multi-page daily aggregation is covered by mocked tests, not a live multi-page sample.

Identity comparison used the entire EEP users directory and only attendance identities actually seen in the sampled current day and the specified current-month queries. It found 42 EEP accounts, one non-company email, and one distinct observed external identity that matched EEP. Forty-one EEP accounts were not observed in this narrow attendance sample; this is not proof they are unapproved or unmatched. A complete approved-attendance roster was not exposed by these endpoints and was not verified.

## Automated checks

- `npm test` in backend: 34 passed, zero failed, using standard process isolation with permitted child-process and loopback access. The prior sandbox-only attempt failed with `spawn EPERM`; no application architecture change was needed.
- HTTP route tests use mocked users and services with real Express routing and JWT middleware. They confirm unauthenticated rejection, employee self identity and cross-account denial, admin/CEO route access, export authorization and legacy write rejection. They do not prove production account setup.
- Source-only frontend lint passed. `npm run lint` passed with 1,620 warnings from the pre-existing generated `dist` bundle and no reported errors.
- Production frontend build passed to a temporary directory; Vite warned about a chunk over 500 kB.
- Headless Chrome with synthetic local responses passed employee attendance rendering, Karachi wall-clock display, working-duration display and the extension instruction; admin and CEO company views rendered. A separate synthetic upstream 503 browser test showed goals, Asana and WES dashboard sections still rendered. Interactive filters, export and real role sessions were not exercised in a production browser.
- Existing mocked tests cover malformed responses, timeouts, identity checks, inactive history, missing records, CSV formula escaping, pagination and no local fallback. No browser was connected to production.

Outstanding: test a live incomplete/nullable record and multi-page daily roster, confirm approved-roster identity reconciliation and legacy correction disposition, and perform an end-to-end pilot with actual employee/HR/CEO sessions. Production readiness is conditional on those checks.

## Attendance redesign QA

- Backend regression: 37 tests passed with the standard `npm test` command using permitted child processes and loopback. New tests verify sorting across the complete roster before pagination, records-first behavior, and invalid sort rejection.
- Frontend source lint and production build passed. Full `npm run lint` passed with 1,620 warnings from the existing generated `dist` bundle. The production bundle still triggers Vite's chunk-size warning.
- A read-only live daily adapter request with descending duration sorting completed successfully; no attendance or employee records were changed.
- Headless Chrome with synthetic local data rendered the redesigned company overview at 1920, 1440, 1366, 1024 and 768 pixels; an emulated true 390-pixel viewport had no page-level horizontal overflow. Data tables use their own scroll container on narrow screens.
- Interactive synthetic checks passed: previous/next day, failed refresh retaining and labeling previous results, search and focus retention, filter controls, employee tab, next-month navigation, report generation, broken-avatar fallback, and report export control. No browser console errors or warnings were observed in that interaction run. Existing HTTP role tests cover employee denial and HR/CEO authorization; actual signed-in production role sessions were not exercised.
- Sanitized screenshots: `screenshots/attendance-before.png`, `attendance-after.png`, `attendance-employee.png`, and `attendance-mobile.png`. These use fictional employees and local mock responses.
- The directory has no verified alternative attendance identity for its non-company login account. No automatic mapping or schema migration was introduced. HR must resolve that identity before the account can use self-attendance.
- Live incomplete/null records, live multi-page daily results, production-role browser testing, and the legacy correction disposition remain outstanding. The mobile navigation menu was collapsed to avoid consuming the full first screen; other EEP views were not exhaustively browser-tested after this responsive layout change.
