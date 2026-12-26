import { useMemo, useState } from 'react';
import EmployeeAvatar from '../../../shared/components/EmployeeAvatar';
import { EmptyState, Metric } from '../../../shared/components/DesignSystem';
import AttendanceCalendar from './AttendanceCalendar';
import AttendanceStatusBadge from './AttendanceStatusBadge';
import AttendanceTable from './AttendanceTable';
import { duration, formatTime } from './formatAttendance';
import { monthLabel, workMode, yes } from './attendanceUI';

const orNull = (value) => (value === '—' ? null : value);

export default function EmployeeAttendance({ data, month, onMonth, manage, directory, employeeId, onEmployee }) {
  const [selected, setSelected] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const employee = data?.employee;
  const summary = data?.summary;
  const today = data?.today;
  const records = data?.records;

  const list = useMemo(
    () => (records || []).slice().sort((a, b) => (sort === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))),
    [records, sort],
  );
  const matches = directory.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(search.toLowerCase()));
  const details = [employee?.department, employee?.designation, employee?.email].filter(Boolean).join(' · ');

  return (
    <div className="space-y-5">
      {(manage || employee) && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 items-center gap-3">
            {employee && (
              <>
                <EmployeeAvatar name={employee.name} src={employee.picture} size="h-11 w-11" />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold tracking-tight">{employee.name}</h2>
                  <p className="truncate text-xs text-slate-500">{details}{manage && employee.status !== 'active' ? ' · Inactive account' : ''}</p>
                </div>
              </>
            )}
          </div>
          {manage && (
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <input type="search" aria-label="Find employee" className="ui-field w-full sm:w-48" placeholder="Find by name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
              <select aria-label="Employee" className="ui-field w-full sm:w-56" value={employeeId} onChange={(event) => { onEmployee(event.target.value); setSelected(''); }}>
                <option value="me">My attendance</option>
                {matches.map((person) => <option key={person.id} value={person.id}>{person.name}{person.status === 'active' ? '' : ` (${person.status})`}</option>)}
                {employeeId !== 'me' && !matches.some((person) => person.id === employeeId) && <option value={employeeId}>{employee?.name || 'Selected employee'}</option>}
              </select>
            </div>
          )}
        </div>
      )}

      {data && (
        <>
          <section>
            <div className="lead-strip">
              <div className="ui-ink">
                <h2 className="metric-label">Today</h2>
                <p className="lead-value !text-[26px]">{today?.checkInTime ? orNull(formatTime(today.checkInTime)) : 'Not checked in'}</p>
                <div className="mt-1.5"><AttendanceStatusBadge value={today?.attendanceStatus || (today ? 'Status unavailable' : 'No Record')} /></div>
              </div>
              <div className="metric-strip">
                <Metric label="Check-out" value={orNull(formatTime(today?.checkOutTime))} note={yes(today?.offTime) ? 'Early checkout' : null} />
                <Metric label="Working time" value={today?.checkOutTime ? orNull(duration(today.totalWorkingMinutes)) : null} note={today && !today.checkOutTime ? 'Shown after check-out' : null} />
                <Metric label="Arrival" value={today?.checkInTime ? (yes(today?.isLate) ? 'Late' : 'On time') : null} note="As marked in Attendance" />
                <Metric label="Work mode" value={workMode(today)} />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">{today ? '' : 'No record yet. A missing record does not mean absence. '}Mark attendance in the 9Xero Attendance Chrome extension.</p>
          </section>

          <section>
            <h2 className="ui-section-title mb-2">{monthLabel(month)}</h2>
            <div className="metric-strip">
              <Metric label="Working hours" value={summary?.totalWorkingHours} note="Completed days" />
              <Metric label="Recorded days" value={summary?.presentDays} note={summary ? `${summary.onSiteDays ?? '—'} on-site, ${summary.workFromHomeDays ?? '—'} from home` : null} />
              <Metric label="Incomplete" value={summary?.incompleteDays} note={summary?.completedDays == null ? 'Missing a check-out' : `${summary.completedDays} completed`} />
              <Metric label="Late arrivals" value={summary?.lateDays} />
              <Metric label="Early checkout" value={summary?.earlyCheckoutDays} />
            </div>
          </section>

          <div className="grid items-start gap-5 xl:grid-cols-[336px_minmax(0,1fr)]">
            <AttendanceCalendar month={month} onMonth={(value) => { onMonth(value); setSelected(''); }} records={records} selected={selected} onSelect={setSelected} />
            <section className="ui-panel min-w-0">
              <div className="ui-panel-header">
                <h2 className="ui-section-title">Attendance history</h2>
                <select aria-label="Sort history" className="ui-field" value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
              <AttendanceTable rows={list} empty={<EmptyState title={`No records in ${monthLabel(month)}`}>Days appear here after a check-in. A missing record does not mean absence.</EmptyState>} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
