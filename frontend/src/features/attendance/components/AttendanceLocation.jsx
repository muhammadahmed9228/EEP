import { formatTime } from './formatAttendance';
function Point({value,accuracy,capturedAt}) {
 const parts=typeof value==='string'&&/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(value.trim())?value.trim().split(',').map(Number):[];
 const valid=parts.length===2&&parts.every(Number.isFinite)&&Math.abs(parts[0])<=90&&Math.abs(parts[1])<=180;
 return <div className="space-y-1 text-xs"><p>Latitude: {valid?parts[0]:'Not captured'}</p><p>Longitude: {valid?parts[1]:'Not captured'}</p><p>Accuracy: {typeof accuracy==='number'&&accuracy>=0?accuracy+' m':'Not captured'}</p><p>Captured: {capturedAt?formatTime(capturedAt):'Not captured'}</p></div>;
}
export default function AttendanceLocation({record}) {
 return <details onClick={event=>event.stopPropagation()}><summary className="cursor-pointer py-2 font-medium">Location details</summary><div className="grid min-w-40 gap-3 py-2"><section><p className="mb-1 font-semibold">Check-in</p><Point value={record?.location} accuracy={record?.locationAccuracyMeters} capturedAt={record?.checkInAt}/></section><section><p className="mb-1 font-semibold">Check-out</p><Point value={record?.checkOutLocation} accuracy={record?.checkOutAccuracyMeters} capturedAt={record?.checkOutAt}/></section></div></details>;
}
