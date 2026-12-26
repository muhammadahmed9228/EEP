import { StatusBadge } from '../../../shared/components/DesignSystem';

const notLinkedHelp = 'HR needs to link an approved Attendance email. Personal Gmail is supported when enabled.';

export default function AttendanceStatusBadge({ value, tone }) {
  if (!value) return <span className="text-slate-400">—</span>;
  const title = String(value).toLowerCase() === 'attendance not linked' ? notLinkedHelp : undefined;
  return <StatusBadge status={value} tone={tone} title={title} />;
}
