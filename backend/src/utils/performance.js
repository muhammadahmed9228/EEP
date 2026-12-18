const { AsyncLocalStorage } = require('node:async_hooks');
const { performance } = require('node:perf_hooks');
const context = new AsyncLocalStorage();

function record(kind, name, durationMs, extra = {}) {
  const scope = context.getStore();
  if (scope && kind === 'upstream') scope.upstreamRequests++;
  if (scope && kind === 'cache') scope.cache[extra.status] = (scope.cache[extra.status] || 0) + 1;
  if (process.env.PERFORMANCE_LOGGING === 'true') console.info(JSON.stringify({ event: 'performance', kind, name, durationMs: Math.round(durationMs), ...extra }));
}
async function timed(kind, name, operation) {
  const started = performance.now();
  try { return await operation(); }
  finally { record(kind, name, performance.now() - started); }
}
function middleware(req, res, next) {
  const started = performance.now();
  const scope = { upstreamRequests: 0, cache: {} };
  res.once('finish', () => record('endpoint', req.route?.path || 'router', performance.now() - started, { method: req.method, status: res.statusCode, ...scope }));
  context.run(scope, next);
}
module.exports = { record, timed, middleware };
