import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getMyGoalPlansThunk,
  getAllGoalPlansThunk,
  setPlansFilters,
  setPlansPage,
} from "../goalSlice";

export const useGoalPlans = ({ mode = "my", autoFetch = true } = {}) => {
  const dispatch = useDispatch();
  const {
    myPlans,
    allPlans,
    plansPagination,
    plansFilters,
    plansLoading,
    actionLoading,
    error,
  } = useSelector((state) => state.goals);

  const loadMyPlans = useCallback(
    (params = {}) => {
      return dispatch(getMyGoalPlansThunk(params));
    },
    [dispatch]
  );

  const loadAllPlans = useCallback(
    (overrideParams = {}) => {
      return dispatch(getAllGoalPlansThunk(overrideParams));
    },
    [dispatch]
  );

  useEffect(() => {
    if (!autoFetch) return;
    if (mode === "my") {
      loadMyPlans();
    } else if (mode === "all") {
      loadAllPlans();
    }
  }, [
    autoFetch,
    mode,
    loadMyPlans,
    loadAllPlans,
    plansFilters.type,
    plansFilters.status,
    plansFilters.period,
    plansPagination.page,
    plansPagination.limit,
  ]);

  const updatePlansFilters = useCallback(
    (newFilters) => {
      dispatch(setPlansFilters(newFilters));
    },
    [dispatch]
  );

  const changePlansPage = useCallback(
    (page) => {
      dispatch(setPlansPage(page));
    },
    [dispatch]
  );

  const resetPlansFilters = useCallback(() => {
    dispatch(setPlansFilters({ type: "", status: "", period: "" }));
  }, [dispatch]);

  return {
    plans: mode === "my" ? myPlans : allPlans,
    myPlans,
    allPlans,
    pagination: plansPagination,
    filters: plansFilters,
    loading: plansLoading,
    actionLoading,
    error,
    loadMyPlans,
    loadAllPlans,
    updatePlansFilters,
    changePlansPage,
    resetPlansFilters,
  };
};

export default useGoalPlans;