# Task Performance loading verification

## Trace and findings

Browser AsanaStatsPage -> useAsanaStats -> Redux getAsanaStatsThunk -> shared api/readStore -> GET /api/v1/asana-stats/me (or HR/CEO employees/:id) -> verifyAuth/authorize -> getEmployeeStats -> current active User/link/workspace lookup -> getAssignedTasks -> getAccessToken -> bounded Asana transport -> paginated GET /tasks -> calculateStats -> response -> cards and paginated task table. The browser caches statistics for 30 seconds; the backend complete task snapshot has a five-minute fresh TTL. Existing identical in-flight reads coalesce. Backend identity/link checks still run before cached task reads. Explorer separately verifies current workspace membership before returning statistics.

Tasks use 100-row pages with opaque cursor offsets; later pages depend on earlier offsets. Maximum 20 pages fails explicitly rather than returning partial totals. All-history completion scanning is necessary for the existing all-visible-assigned no-deadline total and cross-month snapshot reuse. No narrowed date filter, parallel cursor guessing, cache extension or permission bypass was introduced.

Confirmed local bottlenecks: HR/CEO directory pages loaded serially, and selection stayed disabled until all pages completed. Timezone conversion ran repeatedly for the same task during status and presentation calculations.

## Changes

AsanaStatsPage now uses services/taskDirectory.js: first page publishes immediately; remaining pages load two at a time in page order. Selection becomes usable after the first page. Changed/incomplete later pagination fails instead of claiming a complete directory. Unmounted views stop publishing and scheduling further batches. Existing employee API authorization and caches apply.

asanaStats.service.js computes each selected task's due and completion dates once, reusing them for status and presentation. Totals, sorting, timed deadlines, PKT boundaries and all-history no-deadline scope are preserved. Existing task pagination, transport limits, cache keys and freshness are unchanged.

## Measurements

Live read-only configured PAT owner: 18 visible assigned tasks; selected current month had zero due tasks. No MongoDB connection or OAuth refresh was used. Token and identity values are never emitted by the runner.

- Before: cold task-client plus calculation 824ms, 1 Asana request, 822ms upstream; warm below 1ms, 0 requests.
- After: cold 375ms, 1 request, 372ms upstream; warm below 1ms, 0 requests. Calculation approximately 1ms in both. The live difference is network variability; no demonstrated live loading speedup.
- Synthetic calculation: 1,900 timed completed tasks x 30 iterations, same summary; 1,416ms before / 825ms after (about 42% less calculation time).
- Controlled directory: five pages, 60ms delay per page, five requests before and after. First usable content 321ms / 63ms; complete 321ms / 188ms; maximum concurrency 1 / 2. These are synthetic helper measurements, not production browser timings.
- Updated Chrome fixture: 700ms statistics delay, five 100ms directory pages. Cold task content 1,545ms; warm SPA return 15ms; one statistics request total. First directory usable at 931ms, complete at 1,165ms from navigation. Two assertions passed, no browser exceptions. This is an after-only synthetic browser check, not a browser before/after improvement claim.

## Validation and limits

12 focused tests passed across the Asana pagination/calculation, cache/authorization and directory suites; the final changed calculation test verifies conversion count and timezone/filter/no-deadline behavior. Frontend source lint and isolated production build passed. Existing before/after calculation output equivalence was also verified before adding permanent expected-value assertions.

An authenticated production EEP browser session was unavailable. Therefore production browser-to-EEP HTTP timing, production MongoDB latency, OAuth token lookup/refresh timing and slow employees with larger histories were not measured. Live credentials were available for read-only Asana PAT-owner measurements only. No end-to-end production speedup is claimed. Artifacts: .tmp/asana-loading-{before,after}.json, .tmp/task-directory-benchmark.json and .tmp/task-loading-browser/.

No Attendance changes or Attendance benchmark execution occurred for this task. No production writes, commits, pushes or deployments.
