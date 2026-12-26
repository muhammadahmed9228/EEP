import { useEffect, useState } from "react";
import { Button, SearchField, Segmented } from "../../../shared/components/DesignSystem";

const types = [
  { value: "", label: "All" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
];

const GoalFilters = ({ filters, onFilterChange, onReset, showStatusFilter = true }) => {
  const [searchInput, setSearchInput] = useState(filters.search || "");

  useEffect(() => {
    setSearchInput(filters.search || "");
  }, [filters.search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) {
        onFilterChange({ search: searchInput.trim() });
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput, filters.search, onFilterChange]);

  const hasActiveFilters = Boolean(filters.search || filters.type || (showStatusFilter && filters.status));

  return (
    <div className="ui-toolbar">
      <Segmented label="Goal type" value={filters.type} onChange={(type) => onFilterChange({ type })} options={types} />
      <SearchField label="Search goal templates" className="w-full sm:w-64" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search goals" />
      {showStatusFilter && (
        <select value={filters.status} onChange={(e) => onFilterChange({ status: e.target.value })} aria-label="Filter by template status" className="ui-field">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      )}
      {hasActiveFilters && <Button variant="ghost" onClick={onReset}>Clear filters</Button>}
    </div>
  );
};

export default GoalFilters;
