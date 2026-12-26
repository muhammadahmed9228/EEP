import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import DataFreshness from '../../../shared/components/DataFreshness';
import { Button, EmptyState, Notice, Segmented, TableSkeleton } from '../../../shared/components/DesignSystem';
import Disclosure from '../../../shared/components/Disclosure';
import Pagination from '../../../shared/components/Pagination';
import { exportAttendanceReport, fetchAttendanceReport } from '../services/attendanceService';
import AttendanceTable from './AttendanceTable';
import { shiftDate, shiftMonth, todayPKT } from './attendanceUI';

const presets = ['Today', 'Yesterday', 'Last 7 days', 'This month', 'Last month'];

function presetRange(name) {
  const today = todayPKT();
  const month = today.slice(0, 7);
  if (name === 'Today') return [today, today];
  if (name === 'Yesterday') { const day = shiftDate(today, -1); return [day, day]; }
  if (name === 'Last 7 days') return [shiftDate(today, -6), today];
  if (name === 'This month') return [`${month}-01`, today];
  return [`${shiftMonth(month, -1)}-01`, shiftDate(`${month}-01`, -1)];
}

const selects = [
  ['Account status', 'status', [['active', 'Active'], ['inactive', 'Inactive'], ['all', 'All accounts']]],
  ['Attendance', 'attendanceStatus', [['', 'All statuses'], ['Checked In', 'Checked In'], ['Checked Out', 'Checked Out'], ['No Record', 'No Record']]],
  ['Work mode', 'workStatus', [['', 'All modes'], ['On-site', 'On-site'], ['Work-from-home', 'Work-from-home']]],
];

const initial = () => ({ from: todayPKT(), to: todayPKT(), employeeId: '', department: '', status: 'active', attendanceStatus: '', workStatus: '', limit: 10 });

export default function AttendanceReports({ directory, departments }) {
  const [form, setForm] = useState(initial);
  const [active, setActive] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const version = useRef(0);
  useEffect(() => () => { version.current++; }, []);

  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const run = async (params, page = 1) => {
    const request = ++version.current;
    setLoading(true);
    setError('');
    try {
      const response = await fetchAttendanceReport({ ...params, page });
      if (request === version.current) { setReport(response.data); setActive(params); }
    } catch (failure) {
      if (request === version.current) { setError(failure.message || 'Unable to generate report'); setReport(null); }
    } finally {
      if (request === version.current) setLoading(false);
    }
  };
  const download = async () => {
    if (!active) return;
    setLoading(true);
    setError('');
    try {
      const blob = await exportAttendanceReport({ ...active, page: 1 });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'attendance-report.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure.message || 'Unable to export report');
    } finally {
      setLoading(false);
    }
  };

  const currentPreset = presets.find((name) => {
    const [from, to] = presetRange(name);
    return from === form.from && to === form.to;
  });
  const scope = active && [
    active.from === active.to ? active.from : `${active.from} to ${active.to}`,
    active.employeeId ? directory.find((person) => person.id === active.employeeId)?.name || 'Selected employee' : 'All employees',
    `${active.status} accounts`,
    active.department,
    active.attendanceStatus,
    active.workStatus,
  ].filter(Boolean).join(' · ');

  return (
    <div className="space-y-5">
      <section className="ui-panel">
        <div className="ui-panel-header">
          <div>
            <h2 className="ui-section-title">Historical reports</h2>
            <p className="text-xs text-slate-500">Up to 31 days. No record is not counted as an absence.</p>
          </div>
          <Segmented
            label="Date range"
            value={currentPreset}
            onChange={(name) => { const [from, to] = presetRange(name); setForm((current) => ({ ...current, from, to })); }}
            options={presets.map((name) => ({ value: name, label: name }))}
          />
        </div>
        <div className="space-y-3 p-[18px]">
          <Disclosure desktopOpen title="Report filters">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label><span className="ui-label">From</span><input className="ui-field w-full" type="date" value={form.from} onChange={(event) => change('from', event.target.value)} /></label>
              <label><span className="ui-label">To</span><input className="ui-field w-full" type="date" value={form.to} onChange={(event) => change('to', event.target.value)} /></label>
              <label className="min-w-0">
                <span className="ui-label">Employee</span>
                <select className="ui-field w-full" value={form.employeeId} onChange={(event) => change('employeeId', event.target.value)}>
                  <option value="">All employees</option>
                  {directory.map((person) => <option key={person.id} value={person.id}>{person.name}{person.status === 'active' ? '' : ` (${person.status})`}</option>)}
                </select>
              </label>
              <label className="min-w-0">
                <span className="ui-label">Department</span>
                <select className="ui-field w-full" value={form.department} onChange={(event) => change('department', event.target.value)}>
                  <option value="">All departments</option>
                  {departments.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              {selects.map(([label, key, options]) => (
                <label key={key}>
                  <span className="ui-label">{label}</span>
                  <select className="ui-field w-full" value={form[key]} onChange={(event) => change(key, event.target.value)}>
                    {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </Disclosure>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={loading} onClick={() => run({ ...form }, 1)}>Generate report</Button>
            <Button disabled={!active || !report || loading} onClick={download}><Download className="h-3.5 w-3.5" />Export CSV</Button>
            <p className="text-xs text-slate-500">{report ? 'Export includes every row of the last generated report.' : 'Generate a report to export it.'}</p>
          </div>
          {error && <Notice tone="danger">{error}</Notice>}
        </div>
      </section>

      {report && active ? (
        <section className="ui-panel" aria-busy={loading}>
          <div className="ui-panel-header">
            <div className="min-w-0">
              <h2 className="ui-section-title">Report results <span className="font-normal text-slate-500">{report.pagination.total}</span></h2>
              <p className="text-xs text-slate-500">{scope}</p>
            </div>
            <DataFreshness data={report} loading={loading} error={error} />
          </div>
          <AttendanceTable company showDate rows={report.records} empty={<EmptyState title="No rows match this report">Widen the date range or clear a filter, then generate it again.</EmptyState>} />
          <Pagination page={report.pagination.page} totalPages={report.pagination.totalPages} total={report.pagination.total} limit={active.limit} loading={loading} onPageChange={(page) => run(active, page)} />
        </section>
      ) : loading ? (
        <section className="ui-panel"><TableSkeleton label="Loading report" /></section>
      ) : null}
    </div>
  );
}
