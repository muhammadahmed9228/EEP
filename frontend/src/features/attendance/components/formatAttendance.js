export const formatTime = value => {
  if (!value) return '—';
  // These API strings are already Asia/Karachi wall-clock times.
  const clock = typeof value === 'string' && value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (clock) {
    const hour = Number(clock[1]), minute = Number(clock[2]), second = Number(clock[3] || 0);
    if (hour > 23 || minute > 59 || second > 59) return '?';
    return `${String(hour % 12 || 12).padStart(2, "0")}:${clock[2]} ${hour < 12 ? "AM" : "PM"}`;
  }
  const d=new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit',hour12:true}).format(d);
};
export const duration = value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '—';
  const mins=Math.round(value); return `${Math.floor(mins/60)}h ${String(mins%60).padStart(2,'0')}m`;
};
export const flag = value => value === true || String(value).toLowerCase() === 'yes' ? 'Yes' : value === false || String(value).toLowerCase() === 'no' ? 'No' : '—';
