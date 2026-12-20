# Test report

Live diagnostics used Asana GETs and MongoDB reads. All writes and migrations in tests used synthetic data in a loopback MongoDB replica set or an isolated browser fixture. Browser results are in [browser-results.json](screenshots/browser-results.json). These tests validate EEP behavior and existing integration contracts under fixtures. They do not validate production Google sign-in or a future Attendance v2 deployment.

The full backend suite passed 74 tests with zero failures or skips when configured for the isolated replica. Chrome passed five identity workflow checks and 51 existing route, viewport and keyboard checks with zero captured runtime exceptions. The production frontend build and source lint passed. The configured lint command exits successfully with existing warnings from tracked generated `dist` assets. [Existing browser regression results](regression-screenshots/final-qa-results.json)

| Evidence | Coverage |
| --- | --- |
| `asanaSync.test.js` | Guests, optional and missing email fields, duplicate matches, explicit review gate, partial pagination and unavailable members |
| `employeeIdentity.test.js` | Independent addresses, personal Google login and CEO role, authorization vs ownership, inactive account preservation, unauthorized login, reviewed apply and exclusion, repeat apply, duplicate conflicts, retained history, concurrent revision conflict, migration dry-run/apply/rollback and v1 company identity reads |
| Existing regression suite | Role routes, integration configuration, upstream failures, idempotency, audit history, WES/Asana statistics and cache primitives |
| Chrome fixture | HR identity profile, identity edits, two-stage Asana decision, 390px layout, Employee denied the People profile route, runtime exception checks |

Screenshots use fictional employees and domains. [Profile desktop](screenshots/employee-identity-desktop.png) · [Profile mobile](screenshots/employee-identity-mobile.png) · [Asana review](screenshots/asana-review-desktop.png)
