const ApiError = require('../../utils/ApiError');
const { timed } = require('../../utils/performance');
let active = 0, blockedUntil = 0;
const queue = [];
const MAX_ACTIVE = 4, MAX_QUEUED = 100;
async function request(operation, name = 'asana') {
  if (Date.now() < blockedUntil) throw new ApiError(503, 'Asana rate limit reached. Retry later');
  if (active >= MAX_ACTIVE) {
    if (queue.length >= MAX_QUEUED) throw new ApiError(503, 'Asana is busy. Retry later');
    await new Promise(resolve => queue.push(resolve));
  } else active++;
  try {
    if (Date.now() < blockedUntil) throw new ApiError(503, 'Asana rate limit reached. Retry later');
    return await timed('upstream', name, operation);
  } catch (error) {
    if (error.response?.status === 429) {
      const header = error.response.headers?.['retry-after'];
      const seconds = Number(header);
      const until = Number.isFinite(seconds) && seconds >= 0 ? Date.now() + seconds * 1000 : Date.parse(header);
      blockedUntil = Math.max(blockedUntil, Number.isFinite(until) ? until : Date.now() + 30000);
    }
    throw error;
  } finally { const next = queue.shift(); if (next) next(); else active--; }
}
module.exports = { request };
