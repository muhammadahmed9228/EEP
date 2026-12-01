import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getAttendanceThunk,
  getCorrectionsThunk,
  setAttendanceMonth,
  setAttendanceEmployeeId,
  setCorrectionFilters,
  setCorrectionPage,
} from "../attendanceSlice";

export const useAttendance = ({ autoFetch = true } = {}) => {
  const dispatch = useDispatch();
  const {
    month,
    selectedEmployeeId,
    records,
    summary,
    corrections,
    correctionFilters,
    correctionPagination,
    loading,
    correctionsLoading,
    actionLoading,
    error,
    correctionsError,
    actionError,
  } = useSelector((state) => state.attendance);

  const loadAttendance = useCallback(
    (overrideParams = {}) => {
      return dispatch(
        getAttendanceThunk({
          employeeId: overrideParams.employeeId ?? selectedEmployeeId,
          month: overrideParams.month ?? month,
        })
      );
    },
    [dispatch, selectedEmployeeId, month]
  );

  const loadCorrections = useCallback(
    (overrideFilters = {}) => {
      return dispatch(getCorrectionsThunk(overrideFilters));
    },
    [dispatch]
  );

  useEffect(() => {
    if (!autoFetch) return;
    loadAttendance();
  }, [autoFetch, loadAttendance, selectedEmployeeId, month]);

  useEffect(() => {
    if (!autoFetch) return;
    loadCorrections();
  }, [
    autoFetch,
    loadCorrections,
    correctionFilters.status,
    correctionFilters.page,
    correctionFilters.limit,
  ]);

  const changeMonth = useCallback(
    (nextMonth) => {
      if (nextMonth) {
        dispatch(setAttendanceMonth(nextMonth));
      }
    },
    [dispatch]
  );

  const changeEmployee = useCallback(
    (nextEmployeeId) => {
      dispatch(setAttendanceEmployeeId(nextEmployeeId));
    },
    [dispatch]
  );

  const changeCorrectionStatus = useCallback(
    (status) => {
      dispatch(setCorrectionFilters({ status, page: 1 }));
    },
    [dispatch]
  );

  const changeCorrectionPage = useCallback(
    (page) => {
      dispatch(setCorrectionPage(page));
    },
    [dispatch]
  );

  return {
    month,
    selectedEmployeeId,
    records,
    summary,
    corrections,
    correctionFilters,
    correctionPagination,
    loading,
    correctionsLoading,
    actionLoading,
    error,
    correctionsError,
    actionError,
    loadAttendance,
    loadCorrections,
    changeMonth,
    changeEmployee,
    changeCorrectionStatus,
    changeCorrectionPage,
  };
};

export default useAttendance;