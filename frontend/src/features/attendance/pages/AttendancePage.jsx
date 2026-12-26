import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { ChevronLeft, ChevronRight, Download, RefreshCw, SlidersHorizontal } from 'lucide-react';
import DataFreshness from '../../../shared/components/DataFreshness';
import { Button, EmptyState, ErrorState, Notice, PageHeader, SearchField, TableSkeleton, Tabs } from '../../../shared/components/DesignSystem';
import Pagination from '../../../shared/components/Pagination';
import useDebouncedValue from '../../../shared/hooks/useDebouncedValue';
import { clearReadCache } from '../../../shared/services/api';
import { fetchEmployees } from '../../employees/services/employeeService';
import AttendanceIdentityProof from '../components/AttendanceIdentityProof';
import AttendanceReports from '../components/AttendanceReports';
import AttendanceSummaryCards from '../components/AttendanceSummaryCards';
import AttendanceTable from '../components/AttendanceTable';
import EmployeeAttendance from '../components/EmployeeAttendance';
import { dateLabel, shiftDate, todayPKT } from '../components/attendanceUI';
import useAttendance from '../hooks/useAttendance';
import { exportAttendanceReport } from '../services/attendanceService';

const defaults = { search: '', department: '', status: 'active', attendanceStatus: '', workStatus: '', page: 1, limit: 10, sort: 'name', order: 'asc', recordsFirst: 'true' };

const advancedFilters = [
  ['Attendance', 'attendanceStatus', [['', 'All statuses'], ['Checked In', 'Checked In'], ['Checked Out', 'Checked Out'], ['No Record', 'No Record']]],
  ['Work mode', 'workStatus', [['', 'All modes'], ['On-site', 'On-site'], ['Work-from-home', 'Work-from-home']]],
  ['Accounts', 'status', [['active', 'Active'], ['inactive', 'Inactive'], ['all', 'All accounts']]],
  ['Sort by', 'sort', [['name', 'Name'], ['checkIn', 'Check-in'], ['checkOut', 'Check-out'], ['duration', 'Duration'], ['attendanceStatus', 'Attendance status']]],
  ['Order', 'order', [['asc', 'Ascending'], ['desc', 'Descending']]],
  ['Records', 'recordsFirst', [['true', 'Records first'], ['false', 'Sort all']]],
];

function AttendanceError({ error, retry, previous }) {
  const pending = error?.includes('pending integration');
  const unlinked = pending || error?.includes('@9xero.com') || error?.toLowerCase().includes('identity');
  if (!unlinked && !previous) return <div className="ui-panel"><ErrorState title="Attendance could not load" message={error} onRetry={retry} /></div>;
  return (
    <Notice tone={unlinked ? 'warning' : 'danger'} action={<button type="button" onClick={retry} className="shrink-0 font-medium underline underline-offset-2">Try again</button>}>
      <strong className="font-semibold">{pending ? 'Gmail is unavailable in this setup.' : unlinked ? 'Attendance is not linked.' : 'Attendance could not refresh.'}</strong>{' '}
      {pending
        ? 'Contact HR to check whether personal Gmail is enabled for Attendance.'
        : unlinked
          ? 'Contact HR to link an approved company email or personal Gmail when enabled.'
          : error}
      {previous && ' Showing previously retrieved data.'}
    </Notice>
  );
}

export default function AttendancePage() {
  const { user } = useSelector((state) => state.auth);
  const manage = ['admin', 'superadmin'].includes(user?.role);
  const { month, selectedEmployeeId, individual, daily, loadIndividual, loadDaily, changeMonth, changeEmployee } = useAttendance();
  const [tab, setTab] = useState(manage ? 'daily' : 'employee');
  const [date, setDate] = useState(todayPKT);
  const [filters, setFilters] = useState(defaults);
  const [directory, setDirectory] = useState([]);
  const [directoryError, setDirectoryError] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const effectiveId = manage ? selectedEmployeeId || 'me' : 'me';

  useEffect(() => {
    if (!manage) return;
    let active = true;
    (async () => {
      try {
        let page = 1, pages = 1;
        const items = [];
        do {
          const response = await fetchEmployees({ page, limit: 100 });
          items.push(...(response.data?.employees || []));
          pages = response.data?.pagination?.totalPages || 1;
          page++;
        } while (active && page <= pages && page <= 50);
        if (active) {
          setDirectory(items);
          if (page <= pages) setDirectoryError('Employee list is limited to the first 5,000 accounts.');
        }
      } catch (error) {
        if (active) setDirectoryError(error.message || 'Employee directory unavailable');
      }
    })();
    return () => { active = false; };
  }, [manage]);

  const debouncedSearch = useDebouncedValue(filters.search);
  const dailyArgs = useMemo(
    () => ({ date, ...filters, search: debouncedSearch }),
    [date, debouncedSearch, filters.department, filters.status, filters.attendanceStatus, filters.workStatus, filters.page, filters.limit, filters.sort, filters.order, filters.recordsFirst],
  );
  const dailyKey = JSON.stringify(dailyArgs);
  const individualKey = JSON.stringify({ employeeId: effectiveId, month });

  useEffect(() => {
    if (manage && tab === 'daily' && daily.queryKey !== dailyKey) {
      const timer = setTimeout(() => loadDaily(dailyArgs), 300);
      return () => clearTimeout(timer);
    }
  }, [manage, tab, dailyKey, daily.queryKey, dailyArgs, loadDaily]);
  useEffect(() => {
    if (tab === 'employee' && individual.queryKey !== individualKey) loadIndividual(effectiveId, month);
  }, [tab, individualKey, individual.queryKey, effectiveId, month, loadIndividual]);

  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }));
  const goToDate = (value) => { setDate(value); update('page', 1); };
  const openEmployee = useCallback((employee) => { changeEmployee(employee.id); setTab('employee'); }, [changeEmployee]);
  const refresh = () => {
    clearReadCache();
    return tab === 'daily' ? loadDaily(dailyArgs) : loadIndividual(effectiveId, month);
  };

  const state = tab === 'daily' ? daily : individual;
  const key = tab === 'daily' ? dailyKey : individualKey;
  const data = tab === 'daily' ? state.data : state.queryKey === key ? state.data : null;
  const displayed = tab === 'employee' && !manage && data?.employee?.id !== user?.id ? null : data;
  const busy = state.loading || state.queryKey !== key;
  const stale = Boolean(displayed) && state.dataKey !== key;
  const departments = useMemo(() => [...new Set(directory.map((person) => person.department).filter(Boolean))].sort(), [directory]);
  const activeFilters = [filters.search, filters.department, filters.attendanceStatus, filters.workStatus, filters.status !== 'active'].filter(Boolean).length;
  const showDaily = manage && tab === 'daily';

  const exportDaily = async () => {
    setDownloading(true);
    setDownloadError('');
    try {
      const blob = await exportAttendanceReport({ ...filters, from: date, to: date, page: 1 });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `attendance-${date}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(error.message || 'Export failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader
        title="Attendance"
        description={manage ? 'Who has checked in, who is late, and what is missing.' : 'Your check-ins, hours and history.'}
        actions={
          <>
            {tab !== 'reports' && <Button disabled={state.loading} onClick={refresh}><RefreshCw className={`h-3.5 w-3.5 ${state.loading ? 'animate-spin' : ''}`} />Refresh</Button>}
            {showDaily && <Button disabled={downloading || !displayed || busy || stale} onClick={exportDaily}><Download className="h-3.5 w-3.5" />Export</Button>}
          </>
        }
      >
        {manage && <Tabs label="Attendance sections" value={tab} onChange={setTab} items={[['daily', 'Daily Overview'], ['employee', 'Employee Attendance'], ['reports', 'Reports']]} />}
      </PageHeader>
      <AttendanceIdentityProof />
      {directoryError && manage && <Notice tone="warning">{directoryError}</Notice>}
      {downloadError && <Notice tone="danger">{downloadError}</Notice>}

      {tab === 'reports' ? (
        <AttendanceReports directory={directory} departments={departments} />
      ) : (
        <>
          {showDaily && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-2 text-lg font-semibold tracking-tight">{dateLabel(date)}</h2>
                <div className="flex">
                  <Button className="ui-button-icon rounded-r-none" aria-label="Previous day" onClick={() => goToDate(shiftDate(date, -1))}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button className="ui-button-icon -ml-px rounded-l-none" aria-label="Next day" onClick={() => goToDate(shiftDate(date, 1))}><ChevronRight className="h-4 w-4" /></Button>
                </div>
                <input aria-label="Select date" className="ui-field" type="date" value={date} onChange={(event) => { if (event.target.value) goToDate(event.target.value); }} />
                {date !== todayPKT() && <Button variant="ghost" onClick={() => goToDate(todayPKT())}>Today</Button>}
              </div>
              {displayed && <DataFreshness data={displayed} loading={state.loading} error={state.error} />}
            </div>
          )}

          {state.error && state.queryKey === key && <AttendanceError error={state.error} retry={refresh} previous={Boolean(displayed)} />}

          {tab === 'employee' && <EmployeeAttendance data={displayed} month={month} onMonth={changeMonth} manage={manage} directory={directory} employeeId={effectiveId} onEmployee={changeEmployee} />}
          {busy && !displayed && (
            <div className="space-y-5">
              <AttendanceSummaryCards loading />
              <div className="ui-panel"><TableSkeleton label="Loading attendance" /></div>
            </div>
          )}
          {tab === 'employee' && displayed && <DataFreshness data={displayed} loading={state.loading} error={state.error} />}

          {showDaily && displayed && (
            <>
              <AttendanceSummaryCards summary={displayed.summary} unmatched={displayed.unknownExternalRecords} />
              <section className="ui-panel" aria-busy={busy}>
                <div className="ui-toolbar">
                  <h2 className="ui-section-title mr-auto px-1">Team attendance <span className="ml-1 font-normal text-slate-500">{displayed.pagination.total}</span></h2>
                  <SearchField label="Search by name or email" className="w-full sm:w-56" placeholder="Name or email" value={filters.search} onChange={(event) => update('search', event.target.value)} />
                  <select aria-label="Department" className="ui-field" value={filters.department} onChange={(event) => update('department', event.target.value)}>
                    <option value="">All departments</option>
                    {departments.map((name) => <option key={name}>{name}</option>)}
                  </select>
                  <Button aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}><SlidersHorizontal className="h-3.5 w-3.5" />Filters{activeFilters > 0 && ` (${activeFilters})`}</Button>
                </div>
                {advanced && (
                  <div className="ui-toolbar !items-end !bg-slate-100">
                    {advancedFilters.map(([label, name, options]) => (
                      <label key={name}>
                        <span className="ui-label">{label}</span>
                        <select className="ui-field" value={filters[name]} onChange={(event) => update(name, event.target.value)}>
                          {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                        </select>
                      </label>
                    ))}
                    <Button variant="ghost" onClick={() => setFilters(defaults)}>Clear filters</Button>
                  </div>
                )}
                <div className={`transition-opacity duration-200 ${stale ? 'opacity-60' : ''}`}>
                  <AttendanceTable
                    company
                    rows={displayed.records}
                    onEmployee={openEmployee}
                    empty={activeFilters > 0
                      ? <EmptyState title="No one matches these filters" action={<Button onClick={() => setFilters(defaults)}>Clear filters</Button>}>Try a different name, department or attendance status.</EmptyState>
                      : <EmptyState title={`No employees to show for ${dateLabel(date)}`}>Active employees appear here once they are added in People.</EmptyState>}
                  />
                </div>
                <Pagination page={displayed.pagination.page} totalPages={displayed.pagination.totalPages} total={displayed.pagination.total} limit={filters.limit} loading={busy || stale} onPageChange={(value) => update('page', value)} onLimitChange={(value) => update('limit', value)} />
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
