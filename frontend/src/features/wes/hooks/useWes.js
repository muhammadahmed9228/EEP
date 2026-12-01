import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getWesThunk,
  setWesMonth,
  setWesEmployeeId,
} from "../wesSlice";

export const useWes = ({ autoFetch = true } = {}) => {
  const dispatch = useDispatch();
  const {
    month,
    selectedEmployeeId,
    wesData,
    loading,
    error,
  } = useSelector((state) => state.wes);

  const loadWes = useCallback(
    (overrideParams = {}) => {
      return dispatch(
        getWesThunk({
          employeeId: overrideParams.employeeId ?? selectedEmployeeId,
          month: overrideParams.month ?? month,
        })
      );
    },
    [dispatch, selectedEmployeeId, month]
  );

  useEffect(() => {
    if (!autoFetch) return;
    loadWes();
  }, [autoFetch, loadWes, selectedEmployeeId, month]);

  const changeMonth = useCallback(
    (nextMonth) => {
      if (nextMonth) {
        dispatch(setWesMonth(nextMonth));
      }
    },
    [dispatch]
  );

  const changeEmployee = useCallback(
    (nextEmployeeId) => {
      dispatch(setWesEmployeeId(nextEmployeeId));
    },
    [dispatch]
  );

  const isUnavailable =
    wesData?.status === "unavailable" ||
    wesData?.score === null ||
    wesData?.score === undefined;

  return {
    month,
    selectedEmployeeId,
    wesData,
    isUnavailable,
    loading,
    error,
    loadWes,
    changeMonth,
    changeEmployee,
  };
};

export default useWes;