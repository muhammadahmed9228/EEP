import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getEmployeesThunk,
  setEmployeeFilters,
  setEmployeePage,
} from "../employeeSlice";

export const useEmployees = () => {
  const dispatch = useDispatch();
  const {
    employees,
    directoryCache,
    pagination,
    filters,
    loading,
    actionLoading,
    error,
  } = useSelector((state) => state.employees);

  const loadEmployees = useCallback(
    (overrideParams = {}) => {
      return dispatch(getEmployeesThunk(overrideParams));
    },
    [dispatch]
  );

  useEffect(() => {
    loadEmployees();
  }, [
    loadEmployees,
    filters.search,
    filters.role,
    filters.status,
    pagination.page,
    pagination.limit,
  ]);

  const updateFilters = useCallback(
    (newFilters) => {
      dispatch(setEmployeeFilters(newFilters));
    },
    [dispatch]
  );

  const changePage = useCallback(
    (page) => {
      dispatch(setEmployeePage(page));
    },
    [dispatch]
  );

  const resetFilters = useCallback(() => {
    dispatch(setEmployeeFilters({ search: "", role: "", status: "" }));
  }, [dispatch]);

  return {
    employees,
    directoryCache,
    pagination,
    filters,
    loading,
    actionLoading,
    error,
    loadEmployees,
    updateFilters,
    changePage,
    resetFilters,
  };
};

export default useEmployees;
