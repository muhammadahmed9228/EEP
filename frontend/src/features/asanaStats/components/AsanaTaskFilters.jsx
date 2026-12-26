import { useMemo } from "react";
import { Segmented } from "../../../shared/components/DesignSystem";
import { TASK_STATUSES, countStatuses } from "../taskStatus";

const AsanaTaskFilters = ({ tasks, statusFilter = "all", onStatusChange }) => {
  const options = useMemo(() => {
    const counts = countStatuses(tasks);
    return [
      { value: "all", label: "All", count: tasks.length },
      ...TASK_STATUSES.filter(({ value }) => value !== "unknown" || counts.unknown > 0).map(({ value, label }) => ({ value, label, count: counts[value] })),
    ];
  }, [tasks]);
  return <Segmented label="Filter by task status" value={statusFilter} onChange={onStatusChange} options={options} />;
};

export default AsanaTaskFilters;
