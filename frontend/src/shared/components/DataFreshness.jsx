const when = (value) => {
  const date = new Date(value);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
};

// One quiet line that says how old the data is. `quiet` renders it only when the data
// is stale or a refresh failed, for places that already show a page-level time.
export default function DataFreshness({ data, loading = false, error = null, quiet = false }) {
  if (!data) return null;
  const stale = data.cache?.status === "stale";
  if (quiet && !error && !stale) return null;
  const snapshot = data.cache?.retrievedAt || data.retrievedAt || data.calculatedAt || data.clientCache?.receivedAt;
  if (!snapshot && !error && !loading && !stale && !data.month) return null;
  const state = error ? "Previously retrieved data" : loading ? "Refreshing" : stale ? "Cached, refreshing in the background" : "Updated";
  return (
    <div className="text-xs text-slate-500" role="status">
      <p title={snapshot ? new Date(snapshot).toLocaleString() : undefined}>
        {state}
        {snapshot ? ` ${error || stale || loading ? "from " : ""}${when(snapshot)}` : ""}
        {data.month ? ` · Report ${data.month}` : ""}
      </p>
      {error && <p className="text-amber-800">Refresh failed: {error}</p>}
    </div>
  );
}
