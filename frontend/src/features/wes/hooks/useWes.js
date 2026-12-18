import { peekRead } from "../../../shared/services/api";
import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getWesThunk,
  restoreWesSnapshot,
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
      const target = overrideParams.employeeId ?? selectedEmployeeId;
      const period = overrideParams.month ?? month;
      const url = !target || target === 'me' ? '/wes/me' : '/wes/employees/' + target;
      const snapshot = peekRead(url, { params: { month: period } });
      if (snapshot?.data?.data) dispatch(restoreWesSnapshot({ data: snapshot.data.data, employeeId: target || 'me', month: period }));
      return dispatch(
        getWesThunk({
          employeeId: overrideParams.employeeId ?? selectedEmployeeId,
          month: overrideParams.month ?? month,
          force: overrideParams.force ?? true,
        })
      );
    },
    [dispatch, selectedEmployeeId, month]
  );

  useEffect(() => {
    if (!autoFetch) return;
    loadWes({ force: false });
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