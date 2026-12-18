
import { useEffect, useMemo, useRef, useState } from "react";
import DataFreshness from '../../../shared/components/DataFreshness';
import {
  RefreshCw,
  Search,
  Users,
  UserCheck,
  UserX,
  AlertCircle,
  Calendar,
} from "lucide-react";

import {
  fetchAsanaWorkspaceUsers,
  fetchAsanaWorkspaceUserStats,
} from "../services/asanaStatsService";

import AsanaSummaryCards from "./AsanaSummaryCards";
import AsanaTaskFilters from "./AsanaTaskFilters";
import AsanaTaskTable from "./AsanaTaskTable";
import Loader from "../../../shared/components/Loader";

const getError = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

const AsanaUserExplorer = ({ month, onMonthChange }) => {
  const [users, setUsers] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [usersRefreshKey, setUsersRefreshKey] = useState(0);

  const [search, setSearch] = useState("");
  const [linkFilter, setLinkFilter] = useState("all");
  const [selectedGid, setSelectedGid] = useState("");

  const [stats, setStats] = useState(null);
  const statsKey = useRef('');
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [statsRefreshKey, setStatsRefreshKey] = useState(0);
  const [taskStatusFilter, setTaskStatusFilter] = useState("all");

  // Fetch workspace members
  useEffect(() => {
    const controller = new AbortController();

    const loadUsers = async () => {
      setUsersLoading(true);
      setUsersError("");

      try {
        const data = await fetchAsanaWorkspaceUsers(
          controller.signal
        );

        if (controller.signal.aborted) return;

        setUsers(data.users || []);
        setWorkspace({
          cache: data.cache,
          gid: data.workspaceGid,
          total: data.total,
          linked: data.linked,
          notLinked: data.notLinked,
        });
      } catch (err) {
        if (controller.signal.aborted) return;

        setUsers([]);
        setWorkspace(null);
        setUsersError(
          getError(err, "Failed to load Asana workspace users.")
        );
      } finally {
        if (!controller.signal.aborted) {
          setUsersLoading(false);
        }
      }
    };

    loadUsers();

    return () => controller.abort();
  }, [usersRefreshKey]);

  // Retrieve selected user's task statistics
  useEffect(() => {
    const controller = new AbortController();

    const key = JSON.stringify([selectedGid, month]);
    if (statsKey.current !== key) setStats(null);
    else setStats(previous => Date.now() < Date.parse(previous?.cache?.staleUntil || '') ? previous : null);
    statsKey.current = key;
    setStatsError("");
    setTaskStatusFilter("all");

    if (!selectedGid || !month) {
      setStatsLoading(false);
      return () => controller.abort();
    }

    const loadStats = async () => {
      setStatsLoading(true);

      try {
        const data = await fetchAsanaWorkspaceUserStats(
          selectedGid,
          month,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setStats(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          if ([401,403,404,409,422].includes(err.status)) setStats(null);
          setStatsError(
            getError(err, "Failed to retrieve Asana user statistics.")
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setStatsLoading(false);
        }
      }
    };

    loadStats();

    return () => controller.abort();
  }, [selectedGid, month, statsRefreshKey]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        user.name?.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query) ||
        user.asanaUserGid?.includes(query);

      const matchesLink =
        linkFilter === "all" ||
        (linkFilter === "linked" && user.linked) ||
        (linkFilter === "not_linked" && !user.linked);

      return matchesSearch && matchesLink;
    });
  }, [users, search, linkFilter]);

  const selectedUser = users.find(
    (user) => user.asanaUserGid === selectedGid
  );

  const tasks = stats?.tasks || [];

  const filteredTasks = useMemo(() => {
    if (taskStatusFilter === "all") return tasks;

    return tasks.filter(
      (task) =>
        task.status?.toLowerCase() === taskStatusFilter
    );
  }, [tasks, taskStatusFilter]);

  const refreshUsers = () =>
    setUsersRefreshKey((previous) => previous + 1);

  const refreshStats = () =>
    setStatsRefreshKey((previous) => previous + 1);

  const overviewCards = [
    {
      label: "Workspace Users",
      value: workspace?.total,
      icon: Users,
    },
    {
      label: "Linked Employees",
      value: workspace?.linked,
      icon: UserCheck,
    },
    {
      label: "Not Linked",
      value: workspace?.notLinked,
      icon: UserX,
    },
  ];

  return (
    <div className="space-y-6">
      <DataFreshness data={workspace} loading={usersLoading} error={usersError} />
      {/* Workspace overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {overviewCards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              <Icon className="h-5 w-5 text-slate-400" />
            </div>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      {/* Workspace users */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">
              Asana Workspace Users
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Select any workspace member to inspect their tasks.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshUsers}
            disabled={usersLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={usersLoading ? "animate-spin" : ""}
            />
            Refresh Users
          </button>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email or Asana GID..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <select
            value={linkFilter}
            onChange={(e) => setLinkFilter(e.target.value)}
            aria-label="Filter workspace users"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="all">All Workspace Users</option>
            <option value="linked">Linked Employees</option>
            <option value="not_linked">Not Linked</option>
          </select>
        </div>

        {usersLoading ? (
          <div className="p-10">
            <Loader label="Loading Asana workspace users..." />
          </div>
        ) : usersError ? (
          <div
            role="alert"
            className="flex items-start gap-3 p-5 text-sm text-red-700"
          >
            <AlertCircle size={18} className="shrink-0" />
            <span>{usersError}</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No matching workspace users found.
          </p>
        ) : (
          <div className="max-h-80 space-y-2 overflow-y-auto px-5 pb-5">
            {filteredUsers.map((user) => {
              const active =
                user.asanaUserGid === selectedGid;

              return (
                <button
                  key={user.asanaUserGid}
                  type="button"
                  onClick={() => setSelectedGid(user.asanaUserGid)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-slate-900 bg-slate-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user.name}
                    </p>

                    <p className="truncate text-xs text-slate-500">
                      {user.email || "No email available"}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      GID: {user.asanaUserGid}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      user.linked
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {user.linked ? "Linked" : "Not Linked"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Asana user's statistics */}
      {selectedGid && (
        <section className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {selectedUser?.name || stats?.user?.name ||
                    "Selected Asana User"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {selectedUser?.email || stats?.user?.email}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  {selectedUser?.linked
                    ? "Linked to 9Xero People"
                    : "Not linked to a 9Xero People employee"}
                </p>
              </div>

              <button
                type="button"
                onClick={refreshStats}
                disabled={statsLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={statsLoading ? "animate-spin" : ""}
                />
                Refresh Statistics
              </button>
            </div>

            <div className="mt-5 max-w-xs">
              <label
                htmlFor="asana-explorer-month"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Reporting Month
              </label>

              <div className="relative">
                <Calendar
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="asana-explorer-month"
                  type="month"
                  value={month}
                  onChange={(e) => onMonthChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
                />
              </div>
            </div>
          </div>

          {statsLoading && !stats ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10">
              <Loader label="Fetching Asana task statistics..." />
            </div>
          ) : statsError && !stats ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-white p-6"
            >
              <AlertCircle
                size={20}
                className="shrink-0 text-red-600"
              />

              <div>
                <p className="text-sm font-semibold text-red-800">
                  Unable to retrieve task statistics
                </p>
                <p className="mt-1 text-sm text-red-700">
                  {statsError}
                </p>
              </div>
            </div>
          ) : stats?.summary ? (
            <div className="space-y-6">
              <DataFreshness data={stats} loading={statsLoading} error={statsError} />
              <AsanaSummaryCards summary={stats.summary} />

              <AsanaTaskFilters
                statusFilter={taskStatusFilter}
                onStatusChange={setTaskStatusFilter}
                totalCount={tasks.length}
                filteredCount={filteredTasks.length}
              />

              <AsanaTaskTable tasks={filteredTasks} />

              <p className="text-xs text-slate-500">
                Live Asana data for {month}. Statistics include
                tasks due during the selected month. Tasks without
                deadlines are excluded from monthly performance.
                Results may not include private or inaccessible tasks.
              </p>
            </div>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No task statistics available.
            </p>
          )}
        </section>
      )}

      {!selectedGid && (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Select a workspace user above to view their task statistics.
        </p>
      )}
    </div>
  );
};

export default AsanaUserExplorer;
