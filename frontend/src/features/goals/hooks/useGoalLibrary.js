import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getGoalLibraryThunk,
  setLibraryFilters,
  setLibraryPage,
} from "../goalSlice";

export const useGoalLibrary = ({ autoFetch = true, fixedFilters = {} } = {}) => {
  const dispatch = useDispatch();
  const {
    goals,
    libraryPagination,
    libraryFilters,
    libraryLoading,
    actionLoading,
    error,
  } = useSelector((state) => state.goals);

  const loadLibrary = useCallback(
    (overrideParams = {}) => {
      return dispatch(
        getGoalLibraryThunk({
          ...fixedFilters,
          ...overrideParams,
        })
      );
    },
    [dispatch, fixedFilters]
  );

  useEffect(() => {
    if (!autoFetch) return;
    loadLibrary();
  }, [
    autoFetch,
    loadLibrary,
    libraryFilters.search,
    libraryFilters.type,
    libraryFilters.status,
    libraryPagination.page,
    libraryPagination.limit,
  ]);

  const updateFilters = useCallback(
    (newFilters) => {
      dispatch(setLibraryFilters(newFilters));
    },
    [dispatch]
  );

  const changePage = useCallback(
    (page) => {
      dispatch(setLibraryPage(page));
    },
    [dispatch]
  );

  const resetFilters = useCallback(() => {
    dispatch(setLibraryFilters({ search: "", type: "", status: "" }));
  }, [dispatch]);

  return {
    goals,
    pagination: libraryPagination,
    filters: libraryFilters,
    loading: libraryLoading,
    actionLoading,
    error,
    loadLibrary,
    updateFilters,
    changePage,
    resetFilters,
  };
};

export default useGoalLibrary;