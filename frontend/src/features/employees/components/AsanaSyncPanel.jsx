import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Users,
  UserPlus,
  AlertTriangle,
} from "lucide-react";
import Modal from "../../../shared/components/Modal";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import {
  getAsanaWorkspacesThunk,
  previewAsanaThunk,
  syncAsanaThunk,
  importAndSyncAsanaThunk,
  clearAsanaPreview,
} from "../employeeSlice";

const AsanaSyncPanel = ({ isOpen, onClose, onSyncSuccess }) => {
  const dispatch = useDispatch();
  const {
    asanaWorkspaces,
    asanaPreview,
    asanaSyncResult,
    asanaLoading,
    actionError,
  } = useSelector((state) => state.employees);

  const [selectedWorkspace, setSelectedWorkspace] = useState("");
  const [includeGuests, setIncludeGuests] = useState(false);
  const [confirmMode, setConfirmMode] = useState(null); // "sync" | "import_sync" | null

  useEffect(() => {
    if (isOpen) {
      dispatch(getAsanaWorkspacesThunk());
    }
  }, [isOpen, dispatch]);

  const handleClose = () => {
    if (asanaLoading) return;
    setSelectedWorkspace("");
    setIncludeGuests(false);
    setConfirmMode(null);
    dispatch(clearAsanaPreview());
    onClose();
  };

  const handleWorkspaceChange = async (e) => {
    const gid = e.target.value;
    setSelectedWorkspace(gid);
    dispatch(clearAsanaPreview());

    if (gid) {
      await dispatch(previewAsanaThunk({ workspaceGid: gid, includeGuests }));
    }
  };

  const handleIncludeGuestsChange = async (e) => {
    const checked = e.target.checked;
    setIncludeGuests(checked);
    if (selectedWorkspace) {
      dispatch(clearAsanaPreview());
      await dispatch(
        previewAsanaThunk({ workspaceGid: selectedWorkspace, includeGuests: checked })
      );
    }
  };

  const handleConfirmAction = async () => {
    if (!selectedWorkspace || !confirmMode) return;

    const isImportAndSync = confirmMode === "import_sync";
    const thunk = isImportAndSync ? importAndSyncAsanaThunk : syncAsanaThunk;
    const result = await dispatch(
      thunk({ workspaceGid: selectedWorkspace, includeGuests })
    );
    setConfirmMode(null);

    if (thunk.fulfilled.match(result)) {
      toast.success(
        isImportAndSync
          ? "Asana workspace members added and synchronized."
          : "Asana workspace synchronized successfully."
      );
      if (onSyncSuccess) onSyncSuccess();
      await dispatch(
        previewAsanaThunk({ workspaceGid: selectedWorkspace, includeGuests })
      );
    } else {
      toast.error(result.payload || "Asana synchronization failed.");
    }
  };

  const previewUsers = Array.isArray(asanaPreview?.users)
    ? asanaPreview.users
    : [];

  const matched = Array.isArray(asanaPreview?.matched)
    ? asanaPreview.matched
    : previewUsers.filter((u) => u.matchStatus === "matched");

  const unmatched = Array.isArray(asanaPreview?.unmatched)
    ? asanaPreview.unmatched
    : previewUsers.filter((u) => u.matchStatus === "not_found");

  const missingEmail = previewUsers.filter(
    (u) => u.matchStatus === "missing_email"
  );

  const inactiveUsers = previewUsers.filter(
    (u) => u.matchStatus === "inactive"
  );

  const conflicts = Array.isArray(asanaPreview?.conflicts)
    ? asanaPreview.conflicts
    : previewUsers.filter((u) => u.matchStatus === "conflict");

  const canSyncExisting = Boolean(
    selectedWorkspace && asanaPreview && !asanaLoading && matched.length > 0
  );
  const canAddAndSync = Boolean(
    selectedWorkspace &&
      asanaPreview &&
      !asanaLoading &&
      (matched.length > 0 || unmatched.length > 0)
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title="Asana Workspace Synchronization"
        size="lg"
      >
        <div className="space-y-5">
          <p className="text-xs text-slate-600">
            Link existing employee profiles by email, or add all active Asana
            workspace members into 9Xero People and link them in one click.
          </p>

          {/* Workspace Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Select Asana Workspace
            </label>
            <select
              value={selectedWorkspace}
              onChange={handleWorkspaceChange}
              disabled={asanaLoading}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
            >
              <option value="">-- Choose a workspace --</option>
              {asanaWorkspaces.map((ws) => {
                const gid = ws.gid || ws.id;
                return (
                  <option key={gid} value={gid}>
                    {ws.name} ({gid})
                  </option>
                );
              })}
            </select>

            <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeGuests}
                onChange={handleIncludeGuestsChange}
                disabled={asanaLoading}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>
                Include external Asana guests (unchecked = active company members only)
              </span>
            </label>
          </div>

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {asanaLoading && (
            <p className="text-sm text-slate-600 font-medium">
              Communicating with Asana...
            </p>
          )}

          {/* Preview Breakdown */}
          {asanaPreview && !asanaLoading && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs text-emerald-700">Matched</p>
                    <p className="text-base font-bold text-emerald-900">
                      {matched.length}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 flex items-center gap-2.5">
                  <UserPlus className="h-4 w-4 text-sky-600 shrink-0" />
                  <div>
                    <p className="text-xs text-sky-700">New in Asana</p>
                    <p className="text-base font-bold text-sky-900">
                      {unmatched.length}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <div>
                    <p className="text-xs text-amber-700">
                      Conflicts / No Email
                    </p>
                    <p className="text-base font-bold text-amber-900">
                      {conflicts.length + missingEmail.length}
                    </p>
                  </div>
                </div>
              </div>

              {unmatched.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">
                    New Asana Members to Add ({unmatched.length})
                  </p>
                  <div className="border border-sky-200 rounded-lg max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {unmatched.map((item, idx) => (
                      <div
                        key={item.asanaUserGid || idx}
                        className="px-3 py-2 flex items-center justify-between bg-sky-50/30"
                      >
                        <span className="font-medium text-slate-900">
                          {item.name}
                        </span>
                        <span className="text-slate-500">{item.email}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {matched.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Matched Existing Users ({matched.length})
                  </p>
                  <div className="border border-slate-200 rounded-lg max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {matched.map((item, idx) => (
                      <div
                        key={item.asanaUserGid || idx}
                        className="px-3 py-2 flex items-center justify-between"
                      >
                        <span className="font-medium text-slate-900">
                          {item.name || item.employee?.name}
                        </span>
                        <span className="text-slate-500">
                          {item.email || item.employee?.email}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {conflicts.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1">
                  <p className="text-xs font-semibold text-amber-800">
                    Conflicts ({conflicts.length})
                  </p>
                  <ul className="list-disc list-inside text-xs text-amber-700 space-y-1 max-h-28 overflow-y-auto">
                    {conflicts.map((c, idx) => (
                      <li key={c.asanaUserGid || idx}>
                        {c.email || c.name}:{" "}
                        {c.reason ||
                          c.message ||
                          "Linked to a different Asana user"}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {missingEmail.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  {missingEmail.length} Asana user(s) have no email address and
                  will be skipped.
                </p>
              )}

              {inactiveUsers.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  {inactiveUsers.length} inactive employee(s) in 9Xero People
                  will be skipped (only active employees are synced).
                </p>
              )}
            </div>
          )}

          {/* Sync Result */}
          {asanaSyncResult && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Synchronization Complete</p>
                <p className="mt-0.5">
                  {typeof asanaSyncResult.created === "number"
                    ? `Added ${asanaSyncResult.created} new employee(s) and linked ${asanaSyncResult.linked ?? 0} existing employee(s).`
                    : `Linked ${asanaSyncResult.linked ?? 0} employee record(s).`}
                  {asanaSyncResult.skipped > 0
                    ? ` (${asanaSyncResult.skipped} skipped)`
                    : ""}
                </p>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              disabled={asanaLoading}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => setConfirmMode("sync")}
              disabled={!canSyncExisting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Sync Existing Only
            </button>

            <button
              type="button"
              onClick={() => setConfirmMode("import_sync")}
              disabled={!canAddAndSync}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Add &amp; Sync All
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmMode)}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmAction}
        title={
          confirmMode === "import_sync"
            ? "Confirm Add & Sync All"
            : "Confirm Asana Synchronization"
        }
        message={
          confirmMode === "import_sync"
            ? `Add ${unmatched.length} new active employee(s) from Asana and link ${matched.length} existing employee(s)?`
            : `Link ${matched.length} matched existing employee(s) with the selected Asana workspace?`
        }
        confirmLabel={
          confirmMode === "import_sync" ? "Add & Sync All" : "Confirm Sync"
        }
        variant="primary"
        loading={asanaLoading}
      />
    </>
  );
};

export default AsanaSyncPanel;
