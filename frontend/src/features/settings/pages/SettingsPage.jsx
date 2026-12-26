import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import { RefreshCw } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import useAsanaOAuth from "../hooks/useAsanaOAuth";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import EmployeeAvatar from "../../../shared/components/EmployeeAvatar";
import { Button, ErrorState, Notice, PageHeader, Skeleton, StatusBadge, Tag } from "../../../shared/components/DesignSystem";

const roles = {
  [ROLES.SUPERADMIN]: ["CEO", "Full access, including HR accounts and approvals."],
  [ROLES.ADMIN]: ["HR", "Manages employees, attendance access and goal approvals."],
  [ROLES.EMPLOYEE]: ["Employee", "Sees their own attendance, goals and scores."],
};

const formatDate = (value) => (value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Date not recorded");

function AccountBlock({ title, action, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 p-[18px] text-sm md:!rounded-none">
      <h3 className="text-xs font-semibold text-slate-500">{title}</h3>
      <div className="flex-1">{children}</div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

function Fact({ label, value, note }) {
  return (
    <div className="min-w-0 p-[18px] text-sm">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium break-words">{value}</dd>
      <dd className="text-xs text-slate-500">{note}</dd>
    </div>
  );
}

const SettingsPage = () => {
  const { user } = useSelector((state) => state.auth);
  const isAdminOrSuperadmin =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;

  const {
    status,
    loading,
    actionLoading,
    error,
    connect,
    disconnect,
    refresh,
  } = useAsanaOAuth();

  const [searchParams, setSearchParams] = useSearchParams();

  // Handle OAuth callback redirect.
  useEffect(() => {
    if (searchParams.get("asana") === "connected") {
      toast.success("Asana connected.");
      setSearchParams({}, { replace: true });
      refresh();
    }
  }, [searchParams, setSearchParams, refresh]);

  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const isConnected = status?.connected === true;
  const isOAuth = status?.method === "oauth";
  const statusUnknown = !loading && !status;

  const handleDisconnect = async () => {
    await disconnect();
    setConfirmingDisconnect(false);
  };

  const badge = loading && !status
    ? { label: "Checking", tone: "neutral" }
    : statusUnknown
      ? { label: "Status unavailable", tone: "danger" }
      : !isConnected
        ? { label: "Not connected", tone: "neutral" }
        : isOAuth ? { label: "Connected", tone: "success" } : { label: "Connected with a token", tone: "warning" };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your account and the services this workspace is connected to." />

      <section>
        <h2 className="ui-section-title mb-2">Your account</h2>
        <div className="ui-panel grid divide-y divide-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
          <AccountBlock title="Profile" action={<Link className="ui-link" to="/profile/me">Open my profile</Link>}>
            <div className="flex items-center gap-3">
              <EmployeeAvatar name={user?.name} src={user?.picture} size="h-10 w-10" />
              <div className="min-w-0">
                <p className="cell-title truncate" title={user?.name}>{user?.name}</p>
                <p className="truncate text-slate-500" title={user?.email}>{user?.email}</p>
              </div>
            </div>
          </AccountBlock>
          <AccountBlock title="Password and security" action={<Link className="ui-link" to="/profile/me?security=1">Set or change password</Link>}>
            <p className="text-slate-600">Use a password, your approved Google account, or both to sign in.</p>
          </AccountBlock>
          <AccountBlock title="Access" action={isAdminOrSuperadmin && <Link className="ui-link" to="/employees">Manage people</Link>}>
            <Tag tone={user?.role === ROLES.SUPERADMIN ? "ink" : user?.role === ROLES.ADMIN ? "brand" : undefined}>{roles[user?.role]?.[0] || "Employee"}</Tag>
            <p className="mt-1.5 text-slate-600">{roles[user?.role]?.[1] || roles[ROLES.EMPLOYEE][1]}</p>
          </AccountBlock>
        </div>
      </section>

      <section>
        <h2 className="ui-section-title mb-2">Integrations</h2>
        <div className="ui-panel" aria-busy={loading}>
          <div className="ui-toolbar justify-between !gap-x-6 !gap-y-3 !p-[18px]">
            <div className="flex min-w-0 items-start gap-3">
              <svg viewBox="-9 -9 42 42" fill="currentColor" aria-hidden="true" className="h-10 w-10 shrink-0 rounded-lg bg-navy-900 text-white">
                <circle cx="12" cy="6.5" r="4.5" /><circle cx="5.5" cy="17" r="4.5" /><circle cx="18.5" cy="17" r="4.5" />
              </svg>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <h3 className="text-base font-semibold">Asana</h3>
                  <StatusBadge {...badge} />
                </div>
                <p className="text-sm text-slate-500">Supplies the tasks behind Task Performance and half of every WES.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" className="ui-button-icon" onClick={refresh} disabled={loading} aria-label="Check connection" title="Check connection"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /></Button>
              {isAdminOrSuperadmin && status && (isOAuth ? (
                <>
                  <Button onClick={connect} disabled={actionLoading}>Reconnect</Button>
                  <Button variant="danger-quiet" onClick={() => setConfirmingDisconnect(true)} disabled={actionLoading}>Disconnect</Button>
                </>
              ) : (
                <Button variant="primary" onClick={connect} disabled={actionLoading}>{actionLoading ? "Opening Asana" : isConnected ? "Switch to OAuth" : "Connect Asana"}</Button>
              ))}
            </div>
          </div>

          {loading && !status ? (
            <div role="status" aria-label="Checking Asana connection" className="grid gap-4 border-t border-slate-200 p-[18px] sm:grid-cols-3">
              {[0, 1, 2].map((item) => <div key={item} className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-4 w-36" /></div>)}
            </div>
          ) : statusUnknown ? (
            <div className="border-t border-slate-200"><ErrorState title="The connection status could not be checked" message={`${error || "No response from the server."} This does not mean Asana is disconnected.`} onRetry={refresh} /></div>
          ) : (
            <>
              {isConnected && isOAuth && (
                <dl className="grid divide-y divide-slate-200 border-t border-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <Fact label="Asana account" value={status.asanaUser || "Not reported"} note="Tasks visible to this account are counted" />
                  <Fact label="Connected by" value={status.connectedBy?.name || status.connectedBy?.email || "Not recorded"} note={formatDate(status.connectedAt)} />
                  <Fact label="Access token" value="Renews automatically" note={status.expiresAt ? `Current token expires ${formatDate(status.expiresAt)}` : "No expiry reported"} />
                </dl>
              )}
              {isConnected && !isOAuth && (
                <p className="border-t border-slate-200 p-[18px] text-sm text-slate-600">Using a personal access token from the server configuration. It works, but it does not renew itself. {isAdminOrSuperadmin ? "Switch to OAuth so access renews automatically." : "HR or the CEO can switch it to OAuth."}</p>
              )}
              {!isConnected && (
                <p className="border-t border-slate-200 p-[18px] text-sm text-slate-600">Task Performance and WES stay unavailable until Asana is connected. {isAdminOrSuperadmin ? "You will sign in to Asana and return here." : "Ask HR or the CEO to connect it."}</p>
              )}
              {error && <div className="px-[18px] pb-4"><Notice tone="danger">{error}</Notice></div>}
            </>
          )}
        </div>
      </section>

      <ConfirmDialog
        isOpen={confirmingDisconnect}
        onClose={() => !actionLoading && setConfirmingDisconnect(false)}
        onConfirm={handleDisconnect}
        title="Disconnect Asana?"
        message="Task Performance and WES stop working for everyone until Asana is connected again. No tasks are deleted in Asana."
        confirmLabel="Disconnect"
        variant="danger"
        loading={actionLoading}
      />
    </div>
  );
};

export default SettingsPage;
