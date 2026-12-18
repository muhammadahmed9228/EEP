// Memory-only data cache. Session changes and successful mutations invalidate every entry.
export function createReadStore({ maxEntries = 60, maxBytes = 8 * 1024 * 1024, now = Date.now } = {}) {
  const entries = new Map(), pending = new Map();
  let generation = 0, bytes = 0;
  const remove = key => { const entry = entries.get(key); if (entry) bytes -= entry.bytes; entries.delete(key); };
  const clone = (entry, status) => ({ ...structuredClone(entry.value), clientCache: { status, receivedAt: entry.at, expiresAt: entry.until, hardUntil: entry.hardUntil } });
  return {
    clear() { generation++; entries.clear(); pending.clear(); bytes = 0; },
    peek(key) { const entry = entries.get(key); if (!entry || now() >= entry.hardUntil) { remove(key); return null; } return clone(entry, now() < entry.until ? 'cached' : 'stale'); },
    load(key, loader, { ttlMs = 30000, staleMs = 300000, force = false } = {}) {
      const entry = entries.get(key);
      if (!force && entry && now() < entry.until) return Promise.resolve(clone(entry, 'cached'));
      if (pending.has(key)) return pending.get(key);
      if (pending.size >= maxEntries) return Promise.reject(new Error('Too many pending reads. Please retry.'));
      const epoch = generation;
      const promise = Promise.resolve().then(loader).then(value => {
        const at = now();
        const upstreamLimit = Date.parse(value.data?.data?.cache?.staleUntil);
        const hardUntil = Math.min(at + ttlMs + staleMs, Number.isFinite(upstreamLimit) ? upstreamLimit : Infinity);
        const fresh = { value, at, until: Math.min(at + ttlMs, hardUntil), hardUntil, bytes: JSON.stringify(value).length * 2 };
        if (epoch === generation) {
          remove(key);
          for (const [oldKey, old] of entries) if (now() >= old.hardUntil) remove(oldKey);
          if (fresh.bytes <= maxBytes) {
            while (entries.size >= maxEntries || bytes + fresh.bytes > maxBytes) remove(entries.keys().next().value);
            entries.set(key, fresh); bytes += fresh.bytes;
          }
        }
        return clone(fresh, 'fresh');
      }).finally(() => { if (pending.get(key) === promise) pending.delete(key); });
      pending.set(key, promise);
      return promise;
    },
  };
}
export const readKey = (url, params = {}) => JSON.stringify([url, Object.entries(params).filter(([, value]) => value !== undefined && value !== '').sort(([a], [b]) => a.localeCompare(b))]);
