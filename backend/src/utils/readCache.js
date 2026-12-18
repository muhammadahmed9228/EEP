const { record } = require('./performance');
const ApiError = require('./ApiError');
const caches = new Set();

class ReadCache {
  constructor({ name = 'read', maxEntries = 100, maxBytes = 16 * 1024 * 1024, now = Date.now } = {}) {
    this.name = name; this.maxEntries = maxEntries; this.maxBytes = maxBytes; this.now = now;
    this.entries = new Map(); this.pending = new Map(); this.bytes = 0; this.generation = 0;
    caches.add(this);
  }
  remove(key) { const entry = this.entries.get(key); if (entry) this.bytes -= entry.bytes; this.entries.delete(key); }
  clear() { this.generation++; this.entries.clear(); this.pending.clear(); this.bytes = 0; }
  async read(key, load, { ttlMs, staleMs = 0, force = false, serveStale = true } = {}) {
    const time = this.now();
    const entry = this.entries.get(key);
    const metadata = (value, status) => ({ value: value.value, cache: { status, retrievedAt: new Date(value.at).toISOString(), expiresAt: new Date(value.at + ttlMs).toISOString(), staleUntil: new Date(value.at + ttlMs + staleMs).toISOString() } });
    if (!force && entry && time < entry.at + ttlMs) {
      this.entries.delete(key); this.entries.set(key, entry);
      record('cache', this.name, 0, { status: 'hit' });
      return metadata(entry, 'hit');
    }
    const refresh = () => {
      if (this.pending.has(key)) { record('cache', this.name, 0, { status: 'deduplicated' }); return this.pending.get(key); }
      if (this.pending.size >= this.maxEntries) return Promise.reject(new ApiError(503, 'Read service is busy; retry later'));
      const generation = this.generation;
      const promise = Promise.resolve().then(load).then(value => {
        const fresh = { value, at: this.now(), bytes: Buffer.byteLength(JSON.stringify(value)) };
        if (generation === this.generation) {
          this.remove(key);
          for (const [oldKey, old] of this.entries) if (this.now() >= old.at + old.ttlMs + old.staleMs) this.remove(oldKey);
          if (fresh.bytes <= this.maxBytes) {
            while (this.entries.size >= this.maxEntries || this.bytes + fresh.bytes > this.maxBytes) this.remove(this.entries.keys().next().value);
            this.entries.set(key, { ...fresh, ttlMs, staleMs }); this.bytes += fresh.bytes;
          }
        }
        return metadata(fresh, 'miss');
      }).catch(error => {
        // A rejected promise is never retained. Existing valid statistics can survive transient failures,
        // but authentication/permission failures invalidate the previous snapshot.
        if (error.upstreamAuthFailure) this.remove(key);
        if (entry) entry.retryAt = this.now() + 10000;
        throw error;
      }).finally(() => { if (this.pending.get(key) === promise) this.pending.delete(key); });
      this.pending.set(key, promise);
      record('cache', this.name, 0, { status: 'miss' });
      return promise;
    };
    if (serveStale && !force && entry && time < entry.at + ttlMs + staleMs) {
      record('cache', this.name, 0, { status: 'stale' });
      if (!entry.retryAt || time >= entry.retryAt) refresh().catch(() => {});
      return metadata(entry, 'stale');
    }
    if (entry) this.remove(key);
    return refresh();
  }
}
function clearReadCaches() { for (const cache of caches) cache.clear(); }
function invalidateAfterMutation(req, res, next) {
  const relevant = /^\/api\/v1\/(employees|goal-plans|goal-library|attendance-access|asana-oauth)(\/|$)/.test(req.originalUrl || '');
  if (relevant && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) res.once('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) clearReadCaches(); });
  next();
}
module.exports = { ReadCache, clearReadCaches, invalidateAfterMutation };
