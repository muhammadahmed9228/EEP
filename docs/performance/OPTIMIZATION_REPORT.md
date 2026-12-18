# 9Xero People — Performance Audit, Optimization & Verification

Date: 18 December 2026. Workspace: `D:\EEP2`. Branch: `feature/eep-ui-ux-redesign`.

## Outcome and scope

Implemented targeted changes to data loading, shared upstream reads, browser caching, request concurrency, freshness presentation and route bundles. The existing uncommitted UI redesign was preserved. No dependencies, database indexes, production settings or employee records were changed. No push, merge, deployment, OTP email, Google Sheets activation or change to the independent Attendance project was performed.

Controlled benchmarks show substantially faster warm statistics and navigation, and earlier rendering of fast dashboard sources. These results are not a claim that every production cold load now finishes in one second. The reported 30-second production delay was not reproduced end to end during this run. Live read-only samples and controlled before/after measurements are separated below.

## Confirmed causes

1. **Dashboard presentation waited for the slowest performance source.** `frontend/src/features/dashboard/hooks/useDashboardData.js` previously started Goals, WES and Asana concurrently but awaited their combined `Promise.allSettled()` before setting any of their states. Fast goal queries therefore remained hidden behind WES/Asana latency. Attendance was already independent; it remains so.
2. **Duplicate complete Asana retrievals.** `asanaStats.service.js:getEmployeeStats()` and `wes.service.js:getWes()` each reached `asana.tasks.client.js:getAssignedTasks()`. Concurrent dashboard requests fetched the same complete assigned-task pages independently. Navigating to Task Performance or WES fetched them again.
3. **Expensive repeated date formatter construction.** `calculateStats()` constructed `Intl.DateTimeFormat` repeatedly while classifying tasks and completion dates. One reporting-timezone formatter is now reused. Calculation denominators and date semantics are unchanged.
4. **Browser data was discarded unnecessarily.** Asana pending actions cleared statistics. WES had no request-ID guard and could accept an obsolete response after a month or employee change. Dashboard refreshes cleared all metrics. Cached data from one page was not shared with another.
5. **Full-history pagination makes cold requests expensive.** Asana requests all visible assigned tasks, including historical completed tasks, because undated tasks and multiple reporting months are supported. Sequential pages remain necessary to follow pagination offsets. At the sampled live per-page latency, large uncached datasets can still take seconds. This optimization does not truncate them or change eligibility.
6. **Attendance Access status batches were serial.** `/status/bulk` reads processed ten identities per request, with each batch waiting for the previous one. There are now at most two batches concurrently. This is still an authoritative read, with unchanged mutation and expected-version checks.
7. **All feature pages were included in the initial JavaScript bundle.** Routes now load their pages lazily. A boundary inside the authenticated layout keeps the shell visible while the next route loads.

## Live read-only diagnostic

`backend/scripts/performance-readonly-probe.cjs` securely loads the existing backend environment and performs native MongoDB reads and HTTP GETs. It never prints credentials, identities, sensitive payloads or connection strings. MongoDB automatic index/collection creation is disabled for this diagnostic. It does not invoke OAuth refresh or employee-management operations.

| Operation | Measured duration |
| --- | ---: |
| New MongoDB connection | 736ms |
| First employee read | 72ms |
| Warm directory read | 67ms |
| Directory explain, client round trip | 66ms |
| Directory explain, MongoDB execution | 0ms; 42 documents examined |
| Local EEP health, first/repeat | 21ms / 3ms |
| Production Attendance `/today`, first/repeat | 372ms / 234ms |
| Production Asana task page, first/repeat | 1,241ms / 736ms |

Evidence: [live-probe.json](live-probe.json). These are individual samples, not percentiles or uptime guarantees. The Asana probe measures one page for latency diagnosis; it does not calculate a partial attendance/performance report. Real application pagination continues to retrieve all supported pages.

The first external request was not demonstrably a Render cold start. No service was deliberately stopped or forced to sleep. The local EEP process was already serving health checks. Its production Render startup time and hosting tier remain unverified. Database connection establishment is separate from a warm query. The measured directory query does not justify a new production index; no migration was added.

## Before/after measurements

### Backend services

The reproducible synthetic benchmark uses 300 assigned tasks, three pages, 80ms latency per upstream page and 5ms per database read. Both versions use the same data and conditions. The baseline loads the original branch versions through `git show HEAD:...` without checking out or changing files. Each dashboard pair is asserted to contain 300 monthly tasks and WES 88.2 in both versions.

| Scenario | Before | After | Upstream requests before / after |
| --- | ---: | ---: | ---: |
| cold dashboard Asana + WES | 498.4ms | 306.9ms | 6 / 3 |
| warm dashboard Asana + WES | 446.4ms | 37.9ms | 6 / 0 |
| navigate to Asana | 373ms | 15.3ms | 3 / 0 |
| navigate to WES | 394.8ms | 32.6ms | 3 / 0 |
| switch month | 320.3ms | 10.8ms | 3 / 0 |
| switch employee | 378.1ms | 303.3ms | 3 / 3 |
| 10 identical concurrent reads | 1113.3ms | 61.2ms | 30 / 0 |
| 10 cold identical concurrent reads | 1205.2ms | 339ms | 30 / 3 |
| read after successful mutation invalidation | 419.5ms | 304.7ms | 3 / 3 |

All task pages remain included. Database reads intentionally remain fresh: an active account, the current Asana link/workspace, and the monthly goal plan are checked before returning statistics. A new employee requires its own dataset. Changing month can reuse that employee's canonical task snapshot and recalculate the original monthly rules.

Evidence: [before.json](before.json), [after.json](after.json). These durations measure service functions with mocked I/O, not production HTTP round trips.

### Browser loading and navigation

The isolated Chrome fixture uses the preserved redesigned build before optimization and the optimized build. Both receive the same synthetic data and endpoint delays: goals 80ms, attendance 250ms, Asana 900ms and WES 1,400ms. The first visit is a full document load; subsequent visits use SPA links. No CPU/network throttling was applied. Readiness checks wait for actual populated metric values, not initial placeholders.

| Observation | Before | After |
| --- | ---: | ---: |
| Initial dashboard shell | 771ms | 655ms |
| Initial dashboard goals | 2208ms | 746ms |
| Initial dashboard attendance | 1061ms | 904ms |
| Initial dashboard Asana | 2208ms | 1566ms |
| Initial dashboard WES | 2209ms | 2071ms |
| Navigate to Task Performance | 986ms / 1 new request | 48ms / 0 new requests |
| Navigate to WES | 1454ms / 1 new request | 47ms / 0 new requests |
| Return to dashboard: performance metrics ready | 1470ms | 8ms |

The slow source still finishes according to its delay. The improvement is progressive rendering and reuse of valid snapshots; a fast card no longer waits for the slowest card. The shell target was met in this local fixture, but authentication/backend startup can affect it in production.

Evidence: [browser-before.json](browser-before.json), [browser-after.json](browser-after.json). Backend-service and browser-fixture timings are separate experiments and must not be combined into an asserted production latency.

### Bundle size

| JavaScript | Before | After |
| --- | ---: | ---: |
| Entry file | 684.8kB | 358.9kB |
| Entry plus direct HTML preloads | 684.8kB | 434.7kB |
| Same direct files, gzip | 188.4kB | 138.3kB |

Feature chunks are fetched as needed. The bootstrap figures above refer to the entry and direct HTML module-preload files; the selected page can require additional route/shared chunks. Code splitting reduces the initial payload, not necessarily the sum of all JavaScript downloaded after visiting every page. The final Vite build has no >500kB chunk warning.

Evidence: [bundle-sizes.json](bundle-sizes.json).

## Cache policy and security

| Data | Policy | Scope and safeguards |
| --- | --- | --- |
| Canonical Asana tasks | Fresh for 5 minutes | Key includes connection fingerprint, configured workspace and assigned Asana identity. Full snapshot is shared by Dashboard, Task Performance, explorer and WES. Month-specific results are recalculated separately. |
| Asana snapshot retention | Up to a further 5 minutes in freshness metadata | Expired backend task reads wait for refreshed data (`serveStale:false`). The frontend can retain a previous bounded snapshot while that request runs; it updates when the response arrives and labels refresh failures. No backend poll/keep-alive is added. |
| Read-only Asana workspace list | 10 minutes | Connection/workspace-scoped. Current portal-account linking is queried afresh. Membership used to authorize explorer statistics explicitly forces a fresh workspace read; a cached list does not grant access. |
| Current Attendance paginated records | 20 seconds | Endpoint, parameters, date and credential fingerprint in key. Identity/date checks and complete page validation occur before caching. |
| Historical daily Attendance records | 5 minutes | Date-scoped. Current employee directory and identity-review flags are still read afresh before mapping records. |
| Individual Attendance | 20 seconds | User ID, normalized company email, requested month and current PKT date. Includes today's status, so even a historical monthly view uses the short TTL. Identity safeguards are checked before lookup. |
| Browser Asana/WES reads | 30 seconds fresh, at most 5 more minutes retained | Session identity/role, route, reporting period and parameters scope the key. Retention is capped by the backend snapshot hard deadline. Shared across relevant pages. |
| Browser Attendance reads | 15 seconds fresh, 45 more seconds retained | Session/query-scoped. Exports and access management are excluded. |
| Browser directory/goal-list reads | 15 seconds fresh, 45 more seconds retained | Parameters and session are included. Successful writes invalidate browser reads. Directory manual refresh bypasses its browser TTL. |
| WES results and employee authorization | **No persistent backend result/authorization cache** | WES rechecks the goal plan and active employee and derives its existing 50/50 result from the shared task snapshot. Auth/session version, role middleware and management decisions remain authoritative. |

TTL values are explicit at the client call sites and browser `cachePolicy()` in `shared/services/api.js`; no production environment value was changed. Manual statistics refresh bypasses the browser freshness shortcut; the documented backend dataset TTL still applies. Cached labels and the actual upstream retrieval time prevent that from being presented as guaranteed live data.

`backend/src/utils/readCache.js` provides bounded entries, serialized-byte budgets, in-flight deduplication, hard expiry, failure cleanup and generation fences. Four cache instances have limits of 100 task datasets/16MiB, four workspace lists/2MiB, 100 Attendance page sets/8MiB and 100 individual Attendance summaries/8MiB. Byte budgets measure serialized payloads; JavaScript object overhead is additional. Upstream page/content limits and bounded active/queued requests provide further limits. Browser reads have a 60-entry/approximately 8MiB serialized budget and are never written to local/session storage.

The generic backend cache also supports tested stale-while-revalidate operation. For task reporting the selected policy waits for a fresh expired server read, while the UI retains the previous snapshot, avoiding an indefinitely displayed background-refresh claim without a push channel. No permanently rejected promise or failed response is cached.

## Invalidation and freshness behavior

- Successful EEP mutations under employees, goals, Attendance Access and Asana OAuth invalidate backend read caches. Failed requests and normal reads do not. Ordinary login traffic does not evict the entire backend statistics cache.
- OAuth clear/disconnect also invalidates read snapshots. Connection fingerprints prevent a new token/connection from reusing the previous connection's dataset.
- Successful frontend mutations invalidate browser reads. Authentication identity/role changes and 401/403 responses clear them. Redux feature state resets across authentication boundaries.
- In-flight operations begun before invalidation cannot repopulate the new cache generation.
- Asana/WES selection changes clear mismatched data and guard fulfilled/rejected actions by request ID. Dashboard has a version guard. Existing explorer AbortControllers remain in place.
- Dashboard, Asana and WES preserve same-query valid data during refresh. Statistics show retrieval time, report period and cached/refreshing/error status. No loading or failed source is replaced with an invented zero.
- Attendance Access status, approval, activation, deactivation, revocation, operation history, expected-version and idempotency decisions are not served from these caches.
- Attendance reports retain the oldest actual record-snapshot retrieval time when assembling cached dates; report assembly time is not substituted for a fresh external sync time.
- Another Render instance or direct external change does not send an invalidation notification. TTLs bound visibility of changes. This is a per-process cache, not distributed consistency or an authorization store.

## Concurrency and upstream behavior

`asana.transport.js` limits active Asana reads to four and the waiting queue to 100. It honors `Retry-After` by preventing further upstream requests during cooldown; it does not blindly retry or send unlimited parallel pages. Pagination offsets still require sequential pages within each dataset. Existing safety limits fail explicitly rather than silently returning incomplete totals.

Token acquisition shares in-flight work so simultaneous statistics requests do not duplicate token database lookups/refreshes. A rejection clears the pending operation. Attendance retains its existing request/deadline limits. Attendance reports still use up to three date workers; Access status reads use up to two ten-email batches and validate every result before returning a directory.

The Asana task field list now contains the fields used by current reporting; unused assignee/resource-subtype response fields were removed. No N+1 task-detail expansion was introduced.

## Development measurements

Set `PERFORMANCE_LOGGING=true` in the local backend process only when investigating, then restart that process. It is optional and off by default. Structured records include endpoint duration/status, upstream duration/count, cache hit/miss/coalescing and instrumented employee/goal database reads. Logs use static operation names and route templates, never cache keys, tokens, identities or payloads. There is no new telemetry service or excessive default production logging.

Dashboard source durations are available as `performance.getEntriesByType('measure')` entries named `eep.dashboard.goals`, `eep.dashboard.asana`, `eep.dashboard.wes` and `eep.dashboard.attendance`. The last measure for each name is retained. These are local browser timings, not employee identifiers.

## Regression results

- **70 backend tests passed; zero failures/skips.** Coverage includes existing role/security/Attendance/CSV/lifecycle/audit behavior plus cache isolation, TTL/expiry, stale refresh, transient failures, auth-failure eviction, invalidation fences, entry/byte/work bounds, malformed data, authoritative access reads, token deduplication and Retry-After.
- **Configured frontend lint passed.** Existing/generated `dist` code still produces warnings because the configured command scans generated output. Separate source lint exits 0 with no diagnostics. See [regression-results.json](regression-results.json) for the captured count.
- **Standard production build passed.** No dependency installation was needed.
- **51 role/route/viewport/keyboard observations passed** for Employee, HR and CEO in the isolated application fixture, with no captured runtime exceptions: [final-qa-results.json](screenshots/final-qa-results.json). The responsive subset covers dashboard widths 1920/1440/1280/1024/768/390px; it is not an all-route/all-viewport accessibility certification.
- Browser performance checks verify temporary Asana failure retention and rapid Asana/WES month and employee changes: [browser-after.json](browser-after.json). These use synthetic records and do not execute real employee mutations.
- WES remains 50% Asana on-time percentage plus 50% weighted monthly goals. Attendance is not included. Existing task/date/timezone/unknown-completion/undated-task rules remain covered by their existing tests.

The pre-existing attendance security test file now clears read caches before each isolated mocked scenario, so one scenario's snapshot cannot mask the next scenario's intentionally malformed upstream response. The rejection assertion remains unchanged, and new tests verify malformed data is not cached.

## Files changed for performance

Paths are relative to the workspace. This list excludes untouched files from the pre-existing redesign.

```text
backend/src/app.js
backend/src/utils/readCache.js                              (new)
backend/src/utils/performance.js                            (new)
backend/src/integrations/asana/asana.transport.js            (new)
backend/src/integrations/asana/asana.client.js
backend/src/integrations/asana/asana.tasks.client.js
backend/src/integrations/asana/asana.users.client.js
backend/src/integrations/asana/asana.token.js
backend/src/integrations/attendance/attendance.client.js
backend/src/integrations/attendance/attendance-management.client.js
backend/src/modules/asanaStats/asanaStats.service.js
backend/src/modules/asanaStats/asanaUserExplorer.service.js
backend/src/modules/attendance/attendance.service.js
backend/src/modules/wes/wes.service.js
frontend/src/app/AppRouter.jsx
frontend/src/app/store.js
frontend/src/shared/services/api.js
frontend/src/shared/services/readStore.js                    (new)
frontend/src/shared/components/DataFreshness.jsx             (new)
frontend/src/shared/hooks/useDebouncedValue.js                (new)
frontend/src/layouts/DashboardLayout.jsx
frontend/src/features/dashboard/hooks/useDashboardData.js
frontend/src/features/dashboard/pages/DashboardPage.jsx
frontend/src/features/dashboard/components/DashboardStatCard.jsx
frontend/src/features/dashboard/components/ManagementOverview.jsx
frontend/src/features/asanaStats/asanaStatsSlice.js
frontend/src/features/asanaStats/hooks/useAsanaStats.js
frontend/src/features/asanaStats/services/asanaStatsService.js
frontend/src/features/asanaStats/pages/AsanaStatsPage.jsx
frontend/src/features/asanaStats/components/AsanaUserExplorer.jsx
frontend/src/features/wes/wesSlice.js
frontend/src/features/wes/hooks/useWes.js
frontend/src/features/wes/services/wesService.js
frontend/src/features/wes/pages/WesPage.jsx
frontend/src/features/attendance/attendanceSlice.js
frontend/src/features/attendance/pages/AttendancePage.jsx
frontend/src/features/attendance/components/AttendanceReports.jsx
frontend/src/features/employees/employeeSlice.js
frontend/src/features/employees/hooks/useEmployees.js
frontend/src/features/employees/services/employeeService.js
frontend/src/features/employees/pages/EmployeesPage.jsx
backend/test/attendanceIntegration.test.js
backend/test/asanaTransport.test.js                          (new)
backend/test/readCache.test.js                               (new)
backend/test/frontendReadStore.test.js                       (new)
backend/test/performanceIntegration.test.js                  (new)
backend/scripts/performance-benchmark.cjs                    (new)
backend/scripts/performance-browser.cjs                      (new)
backend/scripts/performance-readonly-probe.cjs                (new)
docs/performance/*                                          (new report/evidence)
```

## Reproduction and local restart

Run backend checks from its own package directory:

```powershell
cd D:\EEP2\backend
npm test
npm run dev
```

Use a separate frontend terminal:

```powershell
cd D:\EEP2\frontend
npm run lint
npm run build
npm run dev
```

Restart the backend to load the new clients/utilities. Vite hot reload or a browser reload loads the frontend changes. No migration or additional environment credential is required.

The service benchmark never loads `.env` or connects to production:

```powershell
cd D:\EEP2
node backend/scripts/performance-benchmark.cjs docs/performance/before.json --baseline
node backend/scripts/performance-benchmark.cjs docs/performance/after.json
```

`--baseline` requires the original backend implementations to remain available at the branch HEAD; after committing the optimization it will no longer refer to the old version. Preserve the recorded JSON or pin the reviewed pre-optimization revision before comparing again. Chrome and subprocess launches may need the normal local test permissions in a restricted runner. The earlier sandbox EPERM was process-spawn restriction; the standard tests passed with authorized subprocess execution, without an architecture workaround.

The browser benchmark accepts an isolated `/api/v1` fixture build directory and output JSON path; `--verify` adds selection/failure checks. It blocks external DNS from its Chrome process. The read-only live probe is opt-in and may contact the configured production read APIs; do not confuse it with the fully synthetic benchmark.

## Production recommendations and limits

This change is ready for review and a preview/staging validation. Do not infer a guaranteed production p95 from the samples above.

1. Review the existing redesign and this performance diff together on the current feature branch. No source files were reset to create the baseline.
2. Run the same regression/build checks in CI and validate representative authorized accounts and larger task histories in a non-production preview.
3. When deployment is explicitly approved, use the existing Render backend root/start configuration (`backend`, `npm start`) and Netlify frontend build/publish configuration (`frontend`, `npm run build`, `dist`). No hosting config file was found to verify the live dashboard settings; check those settings before release. This task has not pushed or triggered either service.
4. Deploy the backend and frontend together so freshness metadata and browser cache handling match. Restarted Render processes begin with empty caches; instances do not share entries or invalidations. Retain server-only Attendance keys and existing frontend origin/cookie settings.
5. Compare warm/cold endpoint durations and request counts on the actual deployment. Enable sanitized performance logs temporarily if needed, then disable them. Review memory usage before lengthening TTLs or entry budgets.
6. Keep the prior reviewed release available for rollback. Rolling back requires a normal source release, not a database rollback, because no schema or stored record changed.

Asana latency, long complete task histories, rate limits, network transit, platform cold starts and MongoDB connection startup remain external or dataset-dependent constraints. No artificial keep-alive, timeout-only optimization, paid cache service or assumption that Render caused the reported delay was introduced. Multi-instance invalidation and sustained production percentile measurement remain future operational work if traffic warrants them.
