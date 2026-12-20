import Disclosure from '../../../shared/components/Disclosure';
import { useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";

const EmployeeFilters = ({ filters, onFilterChange, onReset }) => {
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

  const hasActiveFilters = Boolean(
    filters.search || filters.role || filters.status
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
      <div className="relative min-w-0 flex-1 max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Name, email or ID"
          aria-label="Search employees"
          className="w-full pl-9 pr-8 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => setSearchInput("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Disclosure desktopOpen title="Filters" className="min-w-0"><div className="flex flex-wrap items-center gap-3">
        <select
          value={filters.role}
          onChange={(e) => onFilterChange({ role: e.target.value })}
          aria-label="Filter by role"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="">All Roles</option>
          <option value={ROLES.SUPERADMIN}>Superadmin (CEO)</option>
          <option value={ROLES.ADMIN}>Admin (HR)</option>
          <option value={ROLES.EMPLOYEE}>Employee</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) => onFilterChange({ status: e.target.value })}
          aria-label="Filter by status"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Reset
          </button>
        )}
      </div></Disclosure>
    </div>
  );
};

export default EmployeeFilters;
