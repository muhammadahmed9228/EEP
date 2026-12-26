
import { useEffect, useMemo, useRef, useState } from "react";
import DataFreshness from '../../../shared/components/DataFreshness';
import { RefreshCw } from "lucide-react";

import {
  fetchAsanaWorkspaceUsers,
  fetchAsanaWorkspaceUserStats,
} from "../services/asanaStatsService";

import AsanaSummaryCards from "./AsanaSummaryCards";
import AsanaTaskFilters from "./AsanaTaskFilters";
import AsanaTaskTable from "./AsanaTaskTable";
import { Button, EmptyState, ErrorState, SearchField, Segmented, StatusBadge, TableSkeleton } from "../../../shared/components/DesignSystem";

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

  const tasks = useMemo(() => stats?.tasks || [], [stats]);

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

  const counts = [
    { value: "all", label: "All", count: workspace?.total },
    { value: "linked", label: "Linked", count: workspace?.linked },
    { value: "not_linked", label: "Not linked", count: workspace?.notLinked },
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <section className="ui-panel lg:sticky lg:top-[calc(var(--header-h)+16px)]">
        <div className="ui-panel-header">
          <div>
            <h2 className="ui-section-title">Workspace users</h2>
            <DataFreshness data={workspace} loading={usersLoading} error={usersError} />
          </div>
          <Button variant="ghost" className="ui-button-icon" onClick={refreshUsers} disabled={usersLoading} aria-label="Refresh users" title="Refresh users"><RefreshCw className={`h-3.5 w-3.5 ${usersLoading ? "animate-spin" : ""}`} /></Button>
        </div>
        <div className="ui-toolbar">
          <SearchField label="Search workspace users" className="w-full" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or Asana ID" />
          <Segmented label="Filter workspace users" value={linkFilter} onChange={setLinkFilter} options={counts} />
        </div>
        {usersLoading ? (
          <TableSkeleton label="Loading Asana workspace users" />
        ) : usersError ? (
          <ErrorState title="Workspace users could not load" message={usersError} onRetry={refreshUsers} />
        ) : !filteredUsers.length ? (
          <EmptyState title="No users match">Clear the search or switch the filter.</EmptyState>
        ) : (
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto lg:max-h-[calc(100dvh-300px)]">
            {filteredUsers.map((user) => (
              <li key={user.asanaUserGid}>
                <button type="button" aria-pressed={user.asanaUserGid === selectedGid} title={`Asana ID ${user.asanaUserGid}`} onClick={() => setSelectedGid(user.asanaUserGid)} className="flex w-full items-center justify-between gap-3 px-[18px] py-2.5 text-left transition-colors hover:bg-slate-50 aria-pressed:bg-brand-50 aria-pressed:shadow-[inset_3px_0_0_var(--brand)]">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{user.name}</span>
                    <span className="block truncate text-xs text-slate-500">{user.email || "No email available"}</span>
                  </span>
                  <StatusBadge label={user.linked ? "Linked" : "Not linked"} tone={user.linked ? "success" : "neutral"} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!selectedGid ? (
        <div className="ui-panel"><EmptyState title="Select a workspace user">Their Asana tasks for the month appear here, even if they are not linked to an employee.</EmptyState></div>
      ) : (
        <section className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight">{selectedUser?.name || stats?.user?.name || "Selected Asana user"}</h2>
              <p className="text-sm text-slate-500">{[selectedUser?.email || stats?.user?.email, selectedUser?.linked ? "linked to an employee" : "not linked to an employee"].filter(Boolean).join(", ")}</p>
            </div>
            <div className="flex items-end gap-2">
              <input id="asana-explorer-month" aria-label="Month" type="month" value={month} onChange={(e) => onMonthChange(e.target.value)} className="ui-field" />
              <Button onClick={refreshStats} disabled={statsLoading}><RefreshCw className={`h-3.5 w-3.5 ${statsLoading ? "animate-spin" : ""}`} />Refresh</Button>
            </div>
          </div>

          {statsLoading && !stats ? (
            <div className="ui-panel"><TableSkeleton label="Loading Asana task statistics" /></div>
          ) : statsError && !stats ? (
            <div className="ui-panel"><ErrorState title="Task statistics could not load" message={statsError} onRetry={refreshStats} /></div>
          ) : stats?.summary ? (
            <>
              <DataFreshness data={stats} loading={statsLoading} error={statsError} />
              <AsanaSummaryCards summary={stats.summary} />
              <AsanaTaskTable
                key={`${selectedGid}-${month}-${taskStatusFilter}`}
                tasks={filteredTasks}
                toolbar={<AsanaTaskFilters tasks={tasks} statusFilter={taskStatusFilter} onStatusChange={setTaskStatusFilter} />}
                empty={<EmptyState title={tasks.length ? "No tasks with this status" : `No tasks due in ${month}`}>{tasks.length ? "Choose another status to see more tasks." : "Private or inaccessible tasks are not included."}</EmptyState>}
              />
              <p className="text-xs text-slate-500">Only tasks due in {month} are counted. Private or inaccessible tasks may be missing.</p>
            </>
          ) : (
            <div className="ui-panel"><EmptyState title="No task statistics available">Choose another month or refresh.</EmptyState></div>
          )}
        </section>
      )}
    </div>
  );
};

export default AsanaUserExplorer;
