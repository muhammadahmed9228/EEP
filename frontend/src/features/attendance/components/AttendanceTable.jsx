import { Fragment, memo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import EmployeeAvatar from '../../../shared/components/EmployeeAvatar';
import { EmptyState } from '../../../shared/components/DesignSystem';
import AttendanceLocation from './AttendanceLocation';
import AttendanceStatusBadge from './AttendanceStatusBadge';
import { duration, formatTime } from './formatAttendance';
import { workMode, yes } from './attendanceUI';

function stateOf(item, record) {
  if (record) return record.attendanceStatus || 'Status unavailable';
  return item.identityStatus === 'invalid_email' ? 'Attendance Not Linked' : 'No Record';
}

// An open day reports zero minutes until check-out, which is not a zero-hour day.
function workedTime(record) {
  if (!record || (!record.checkOutTime && !record.totalWorkingMinutes)) return '—';
  return duration(record.totalWorkingMinutes);
}

function Time({ value, flag }) {
  return (
    <>
      <span className={value ? 'font-medium' : 'text-slate-400'}>{formatTime(value)}</span>
      {flag && <span className="block text-xs font-medium text-amber-800">{flag}</span>}
    </>
  );
}

const Row = memo(function Row({ item, company, showDate, onEmployee, columns }) {
  const [open, setOpen] = useState(false);
  const record = company ? item.record : item;
  const employee = item.employee;
  const role = company && [employee.department, employee.designation].filter(Boolean).join(' · ');
  const toggle = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setOpen((value) => !value);
  };
  return (
    <Fragment>
      <tr role="row" onClick={company && onEmployee ? () => onEmployee(employee) : undefined} className={company && onEmployee ? 'cursor-pointer' : ''}>
        {company ? (
          <td role="cell" className="record-main">
            <div className="flex min-w-0 items-center gap-3">
              <EmployeeAvatar name={employee.name} src={employee.picture} size="h-9 w-9" />
              <div className="min-w-0">
                {onEmployee ? (
                  <button type="button" onClick={(event) => { event.stopPropagation(); onEmployee(employee); }} title={`View attendance for ${employee.name}`} className="cell-title block max-w-full truncate text-left hover:underline">{employee.name}</button>
                ) : (
                  <span className="cell-title block truncate">{employee.name}</span>
                )}
                <span className="block truncate text-xs text-slate-500" title={role || employee.email}>{role || employee.email}</span>
              </div>
            </div>
          </td>
        ) : (
          <td role="cell" className="record-main cell-title whitespace-nowrap">{record?.date}</td>
        )}
        {company && showDate && <td role="cell" data-label="Date" className="whitespace-nowrap">{item.date}</td>}
        <td role="cell" data-label="Check-in"><Time value={record?.checkInTime} flag={yes(record?.isLate) && 'Late'} /></td>
        <td role="cell" data-label="Check-out"><Time value={record?.checkOutTime} flag={yes(record?.offTime) && 'Early checkout'} /></td>
        <td role="cell" data-label="Duration" className={`whitespace-nowrap ${record?.checkOutTime ? '' : 'text-slate-400'}`}>{workedTime(record)}</td>
        <td role="cell" data-label="Work mode" className="hidden xl:table-cell">{workMode(record) || <span className="text-slate-400">—</span>}</td>
        <td role="cell" data-label="Attendance"><AttendanceStatusBadge value={stateOf(item, record)} /></td>
        <td role="cell" className="record-full text-right">
          <details open={open}>
            <summary onClick={toggle} aria-expanded={open} title="Location details" className="inline-flex h-10 list-none items-center gap-1.5 rounded-md text-slate-500 hover:text-slate-900 md:h-8 md:w-8 md:justify-center md:hover:bg-slate-200 [&::-webkit-details-marker]:hidden">
              <span className="font-medium md:sr-only">Location details</span>
              <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
            </summary>
          </details>
        </td>
      </tr>
      {open && (
        <tr role="row" className="row-detail">
          <td role="cell" colSpan={columns}>
            <div className="grid gap-x-8 gap-y-3 py-1 sm:grid-cols-3">
              <section className="min-w-0">
                <h3 className="mb-0.5 text-xs text-slate-500">{company ? 'Employee' : 'Day'}</h3>
                {company ? (
                  <>
                    <p className="break-words">{employee.email}</p>
                    <p>{employee.department || 'Department not set'}</p>
                    <p>{employee.designation || 'Job title not set'}</p>
                  </>
                ) : (
                  <p>{record?.date}</p>
                )}
                <p>Work mode: {workMode(record) || 'Not recorded'}</p>
              </section>
              <AttendanceLocation record={record} />
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
});

// Fixed layout: the columns share the panel's width, so the table can never be wider than
// the page. Email, job details and location live in the expandable row.
export default function AttendanceTable({ rows = [], company = false, showDate = false, onEmployee, empty }) {
  if (!rows.length) return empty || <EmptyState title="No attendance records for this selection">Choose another date or change the filters.</EmptyState>;
  const headers = [
    company ? ['Employee', showDate ? 'w-[25%]' : 'w-[31%]'] : ['Date', 'xl:w-[17%]'],
    company && showDate && ['Date', ''],
    ['Check-in', company ? '' : 'xl:w-[14%]'],
    ['Check-out', company ? '' : 'xl:w-[15%]'],
    ['Duration', ''],
    ['Work mode', `hidden xl:table-cell ${company ? 'xl:w-[14%]' : 'xl:w-[19%]'}`],
    ['Status', company ? 'w-[17%]' : 'w-[20%] xl:w-[17%]'],
  ].filter(Boolean);
  const columns = headers.length + 1;
  return (
    <table role="table" className="ui-table responsive-records md:table-fixed">
      <thead role="rowgroup">
        <tr role="row">
          {headers.map(([label, className]) => <th role="columnheader" scope="col" key={label} className={className}>{label}</th>)}
          <th role="columnheader" scope="col" className="w-14"><span className="sr-only">Details</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((item, index) => (
          <Row
            key={`${item.employee?.id || item.recordId || ''}-${item.date || ''}-${index}`}
            item={item}
            company={company}
            showDate={showDate}
            onEmployee={onEmployee}
            columns={columns}
          />
        ))}
      </tbody>
    </table>
  );
}
