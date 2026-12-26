import { formatTime } from './formatAttendance';

function Point({ title, value, accuracy, capturedAt }) {
  const parts = typeof value === 'string' && /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(value.trim()) ? value.trim().split(',').map(Number) : [];
  const valid = parts.length === 2 && parts.every(Number.isFinite) && Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180;
  return (
    <section>
      <h3 className="mb-0.5 text-xs text-slate-500">{title}</h3>
      <p>Latitude: {valid ? parts[0] : 'Not captured'}</p>
      <p>Longitude: {valid ? parts[1] : 'Not captured'}</p>
      <p>Accuracy: {typeof accuracy === 'number' && accuracy >= 0 ? accuracy + ' m' : 'Not captured'}</p>
      <p>Captured: {capturedAt ? formatTime(capturedAt) : 'Not captured'}</p>
    </section>
  );
}

export default function AttendanceLocation({ record }) {
  return (
    <>
      <Point title="Check-in location" value={record?.location} accuracy={record?.locationAccuracyMeters} capturedAt={record?.checkInAt} />
      <Point title="Check-out location" value={record?.checkOutLocation} accuracy={record?.checkOutAccuracyMeters} capturedAt={record?.checkOutAt} />
    </>
  );
}
