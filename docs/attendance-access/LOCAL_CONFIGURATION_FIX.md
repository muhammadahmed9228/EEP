# Local management configuration fix — 17 December 2026

The previous `url !== BASE` check rejected every management URL except the fixed production endpoint. The configured localhost endpoint therefore produced the generic configuration error even though both management flags, matching management credentials, separate read credentials, and the 90000-ms timeout were valid.

The client now permits exactly `http://localhost:5001/api/v1/integration/employees` when `NODE_ENV=development`. Production, test, staging and unset NODE_ENV retain the production-only HTTPS allowlist. Alternate hosts, ports, paths, userinfo and query strings are rejected. Redirects remain disabled and management authentication remains required. The attendance read client was not changed.

Configuration failures now identify invalid URL, missing management key, shared read/management key, and invalid timeout separately. Disabled EEP management, refused connections, DNS failures, upstream 401/403, upstream 503 and timeouts have distinct sanitized messages.

`server.js` loads `backend/.env` by its absolute module-relative path before importing the app. Exported process environment values still take precedence. The management client reads configuration at request time, not at import time.

## Verification

- Full backend `npm test`: 55 passed, zero failures. Six new cases cover development/production URL boundaries, configuration diagnostics, a synthetic authenticated read-only adapter, safe error translation, and startup environment-load ordering independent of the launch directory.
- A separate authenticated GET /status to the running localhost Attendance service succeeded for a synthetic connectivity-check email, returning `not_registered` and `employee:null`. No approval, record creation or other mutation was requested. This proves local service connectivity; it does not prove the service's backing database is isolated. The regression fixtures use synthetic credentials and do not contact that database.
- EEP health returned HTTP 200 on localhost:5000.
- Vite's running module on localhost:5173 resolved its API base to `http://localhost:5000/api/v1`, not the Attendance server on 5001.
- Neither key was printed; no production management endpoint was called.

## Restart

1. Leave the local Attendance backend running on 5001 with its management flag enabled and its management key configured.
2. In EEP's backend terminal, stop the current process with Ctrl+C, then run:

   ```powershell
   Set-Location D:\EEP2\backend
   npm run dev
   ```

3. Refresh Employees → Attendance Access. If Vite needs restarting, use a separate terminal:

   ```powershell
   Set-Location D:\EEP2\frontend
   npm run dev
   ```

No frontend environment change is required for the verified port-5000 API base. A nodemon instance may already have restarted after the source edit, but environment changes still require a process restart. Nothing was deployed.
