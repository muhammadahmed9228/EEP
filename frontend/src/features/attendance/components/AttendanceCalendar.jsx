import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../shared/components/DesignSystem';
import AttendanceStatusBadge from './AttendanceStatusBadge';
import { formatTime, duration } from './formatAttendance';
import { monthLabel, shiftMonth, todayPKT, yes } from './attendanceUI';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dotClass(record) {
  if (!record) return 'bg-transparent';
  return yes(record.isLate) || !record.checkOutTime ? 'bg-amber-400' : 'bg-emerald-500';
}

function dayClass({ isSelected, future, isToday, record }) {
  const tone = isSelected ? 'bg-navy-900 font-semibold text-white' : record ? 'bg-slate-100 font-medium hover:bg-slate-200' : future ? 'text-slate-400 hover:bg-slate-100' : 'hover:bg-slate-100';
  return `${tone} ${isToday && !isSelected ? '!bg-brand-100 font-semibold ring-1 ring-inset ring-[#d9b400]' : ''}`;
}

export default function AttendanceCalendar({ month, onMonth, records, selected, onSelect }) {
  const [year, monthNumber] = month.split('-').map(Number);
  const offset = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const today = todayPKT();
  const byDate = useMemo(() => new Map(records.map((record) => [record.date, record])), [records]);
  const selectedRecord = byDate.get(selected);

  return (
    <section className="ui-panel">
      <div className="ui-panel-header">
        <h2 className="ui-section-title">Attendance calendar</h2>
        {month !== today.slice(0, 7) && <Button variant="ghost" onClick={() => onMonth(today.slice(0, 7))}>This month</Button>}
      </div>
      <div className="p-3">
        <div className="mb-1 flex items-center justify-between">
          <Button variant="ghost" className="ui-button-icon" onClick={() => onMonth(shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-center text-sm font-semibold">{monthLabel(month)}</span>
          <Button variant="ghost" className="ui-button-icon" onClick={() => onMonth(shiftMonth(month, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
          {weekdays.map((day) => <span key={day} className="py-1.5 text-slate-500">{day}</span>)}
          {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} />)}
          {Array.from({ length: days }, (_, index) => {
            const date = `${month}-${String(index + 1).padStart(2, '0')}`;
            const record = byDate.get(date);
            const future = date > today;
            const isSelected = selected === date;
            return (
              <button
                type="button"
                key={date}
                onClick={() => onSelect(date)}
                aria-label={`${date}: ${record ? record.attendanceStatus || 'Status unavailable' : future ? 'Future date' : 'No record'}`}
                aria-pressed={isSelected}
                className={`flex h-10 flex-col items-center justify-center gap-1 rounded-md text-sm ${dayClass({ isSelected, future, isToday: date === today, record })}`}
              >
                <span className="leading-none">{index + 1}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass(record)}`} />
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-slate-500">
          <span><i className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 align-middle" />Recorded</span>
          <span><i className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-400 align-middle" />Late or incomplete</span>
          <span>No dot: no record</span>
        </div>
      </div>
      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 ui-panel-footer px-[18px] py-2.5 text-sm text-slate-600" aria-live="polite">
        {!selected ? (
          <span className="text-slate-500">Select a day to see its record.</span>
        ) : (
          <>
            <strong className="font-semibold text-slate-900">{selected}</strong>
            {selectedRecord ? (
              <>
                <AttendanceStatusBadge value={selectedRecord.attendanceStatus} />
                <span>{formatTime(selectedRecord.checkInTime)} to {formatTime(selectedRecord.checkOutTime)}</span>
                {selectedRecord.checkOutTime && <span>{duration(selectedRecord.totalWorkingMinutes)}</span>}
              </>
            ) : (
              <span>{selected > today ? 'Future date' : 'No record. This does not mean absence.'}</span>
            )}
          </>
        )}
      </div>
    </section>
  );
}
