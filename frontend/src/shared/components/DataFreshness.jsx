export default function DataFreshness({ data, loading = false, error = null }) {
  if (!data) return null;
  const snapshot = data.cache?.retrievedAt || data.retrievedAt || data.calculatedAt;
  const cached = data.cache?.status === 'hit' || data.cache?.status === 'stale' || data.clientCache?.status === 'cached';
  return <div className="space-y-1 text-xs text-slate-500" role="status">
    <p>{error ? 'Previously retrieved data' : loading ? 'Refreshing; showing previously retrieved data' : data.cache?.status === 'stale' ? 'Cached data; background refresh in progress' : cached ? 'Cached data' : 'Last successful retrieval'}{snapshot ? ` / ${new Date(snapshot).toLocaleString()}` : data.clientCache?.receivedAt ? ` / ${new Date(data.clientCache.receivedAt).toLocaleString()}` : ''}{data.month ? ` / Report ${data.month}` : ''}</p>
    {error && <p className="text-amber-800">Refresh failed: {error}</p>}
  </div>;
}
