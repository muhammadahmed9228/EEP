import { useEffect, useState } from "react";
import Disclosure from "../../../shared/components/Disclosure";
import { Button, SearchField } from "../../../shared/components/DesignSystem";
import { ROLES } from "../../../shared/constants/roles";

const EmployeeFilters = ({ filters, onFilterChange, onReset, children }) => {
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

  const hasActiveFilters = Boolean(filters.search || filters.role || filters.status);

  return (
    <div className="ui-toolbar">
      <SearchField label="Search employees" className="w-full sm:w-52 lg:w-72" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Name, email or ID" />
      <Disclosure desktopOpen title="Filters" className="w-full sm:w-auto">
        <div className="flex flex-wrap items-center gap-2">
          <select value={filters.role} onChange={(e) => onFilterChange({ role: e.target.value })} aria-label="Filter by role" className="ui-field">
            <option value="">All roles</option>
            <option value={ROLES.SUPERADMIN}>CEO</option>
            <option value={ROLES.ADMIN}>HR</option>
            <option value={ROLES.EMPLOYEE}>Employee</option>
          </select>
          <select value={filters.status} onChange={(e) => onFilterChange({ status: e.target.value })} aria-label="Filter by status" className="ui-field">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {hasActiveFilters && <Button variant="ghost" onClick={onReset}>Clear filters</Button>}
        </div>
      </Disclosure>
      <div className="flex flex-wrap items-baseline gap-x-3 px-1 sm:ml-auto">{children}</div>
    </div>
  );
};

export default EmployeeFilters;
