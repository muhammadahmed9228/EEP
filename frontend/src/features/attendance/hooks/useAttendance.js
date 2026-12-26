import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getAttendanceThunk, getDailyThunk, setAttendanceMonth, setAttendanceEmployeeId } from '../attendanceSlice';
export default function useAttendance() {
  const dispatch=useDispatch(); const state=useSelector(s=>s.attendance);
  const loadIndividual=useCallback((employeeId,month)=>dispatch(getAttendanceThunk({employeeId,month})),[dispatch]);
  const loadDaily=useCallback(params=>dispatch(getDailyThunk(params)),[dispatch]);
  const changeMonth=useCallback(value=>dispatch(setAttendanceMonth(value)),[dispatch]);
  const changeEmployee=useCallback(value=>dispatch(setAttendanceEmployeeId(value)),[dispatch]);
  return {...state,loadIndividual,loadDaily,changeMonth,changeEmployee};
}
