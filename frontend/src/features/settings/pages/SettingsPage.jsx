import Disclosure from '../../../shared/components/Disclosure';
import { Link } from "react-router-dom";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Settings,
  Link2,
  Unlink,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Shield,
  ExternalLink,
} from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import useAsanaOAuth from "../hooks/useAsanaOAuth";
import Loader from "../../../shared/components/Loader";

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
      toast.success("Asana connected successfully!");
      setSearchParams({}, { replace: true });
      refresh();
    }
  }, [searchParams, setSearchParams, refresh]);

  const isConnected = status?.connected === true;
  const isOAuth = status?.method === "oauth";
  const isPat = status?.method === "pat";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Settings className="h-6 w-6" />
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage integrations and application configuration.
        </p>
      </div>

      <nav aria-label="Settings sections" className="flex flex-wrap gap-4 border-b border-slate-200 pb-3 text-sm"><span className="font-semibold">Integrations</span><Link className="text-slate-500 hover:text-slate-900" to="/profile/me">My profile</Link><Link className="text-slate-500 hover:text-slate-900" to="/profile/me?security=1">Password & security</Link></nav>
      {/* Asana Integration Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-5 w-5"
                >
                  <circle cx="12" cy="6" r="4" />
                  <circle cx="5.5" cy="17" r="4" />
                  <circle cx="18.5" cy="17" r="4" />
                </svg>
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Asana Integration
                </h2>
                <p className="text-xs text-slate-500">
                  Connect your Asana workspace to sync task data for WES and
                  performance metrics.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Refresh status"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {loading ? (
            <div className="py-6">
              <Loader label="Checking Asana connection..." />
            </div>
          ) : (
            <>
              {/* Connection Status */}
              <div
                className={`flex items-start gap-3 rounded-lg border p-4 ${
                  isConnected
                    ? "border-emerald-200 bg-emerald-50/50"
                    : "border-amber-200 bg-amber-50/50"
                }`}
              >
                {isConnected ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                )}

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      isConnected ? "text-emerald-800" : "text-amber-800"
                    }`}
                  >
                    {isConnected
                      ? isOAuth
                        ? "Connected via OAuth"
                        : "Connected via Personal Access Token"
                      : "Not Connected"}
                  </p>

                  <p
                    className={`text-xs mt-0.5 ${
                      isConnected ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {isConnected
                      ? isOAuth
                        ? "Tokens refresh automatically — no manual intervention needed."
                        : "Using a static token from environment. Consider connecting via OAuth for automatic token refresh."
                      : "Connect Asana to enable task statistics, Asana Performance, and WES scores."}
                  </p>
                </div>
              </div>

              {/* Connection Details */}
              {isConnected && isOAuth && (
                <Disclosure desktopOpen title="Connection details" className="min-w-0"><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {status.asanaUser && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="block text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                        Asana Account
                      </span>
                      <span className="block text-sm font-semibold text-slate-900 mt-0.5">
                        {status.asanaUser}
                      </span>
                    </div>
                  )}

                  {status.connectedBy && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="block text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                        Connected By
                      </span>
                      <span className="block text-sm font-semibold text-slate-900 mt-0.5">
                        {status.connectedBy.name || status.connectedBy.email}
                      </span>
                    </div>
                  )}

                  {status.connectedAt && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="block text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                        Connected On
                      </span>
                      <span className="block text-sm font-semibold text-slate-900 mt-0.5">
                        {new Date(status.connectedAt).toLocaleDateString(
                          undefined,
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}
                      </span>
                    </div>
                  )}

                  {status.expiresAt && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="block text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                        Token Expires
                      </span>
                      <span className="block text-sm font-semibold text-slate-900 mt-0.5">
                        {new Date(status.expiresAt).toLocaleDateString(
                          undefined,
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}
                      </span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        Auto-refreshes before expiry
                      </span>
                    </div>
                  )}
                </div></Disclosure>
              )}

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3">
                  <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-red-700">{error}</p>
                </div>
              )}

              {/* Actions */}
              {isAdminOrSuperadmin && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  {!isOAuth && (
                    <button
                      type="button"
                      onClick={connect}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {actionLoading ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Link2 className="h-4 w-4" />
                      )}
                      <span>
                        {isConnected && isPat
                          ? "Upgrade to OAuth"
                          : "Connect Asana"}
                      </span>
                    </button>
                  )}

                  {isOAuth && (
                    <>
                      <button
                        type="button"
                        onClick={connect}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>Reconnect</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              "Disconnect Asana? All Asana-dependent features (task stats, WES, performance) will stop working until reconnected."
                            )
                          ) {
                            disconnect();
                          }
                        }}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Unlink className="h-4 w-4" />
                        <span>Disconnect</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {!isAdminOrSuperadmin && !isConnected && (
                <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <Shield className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-slate-600">
                    Only administrators can connect or manage the Asana
                    integration. Please contact your HR or CEO.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
