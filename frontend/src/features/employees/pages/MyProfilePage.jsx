import PasswordInput from '../../../shared/components/PasswordInput';
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { KeyRound } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import Loader from "../../../shared/components/Loader";
import Modal from "../../../shared/components/Modal";
import EmployeeDetails from "../components/EmployeeDetails";
import EmployeeForm from "../components/EmployeeForm";
import { changeMyPassword } from "../../auth/services/authService";
import {
  getMyProfileThunk,
  updateEmployeeThunk,
  clearEmployeeErrors,
} from "../employeeSlice";

const MyProfilePage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { myProfile, loading, actionLoading, actionError, error } = useSelector(
    (state) => state.employees
  );

  const [editOpen, setEditOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const [passwordOpen, setPasswordOpen] = useState(searchParams.get("security") === "1");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    dispatch(getMyProfileThunk());
  }, [dispatch]);

  const canEditOwnProfile = user?.role === ROLES.SUPERADMIN;

  const handleUpdate = async (payload) => {
    const targetId = myProfile?.id || myProfile?._id || user?.id || user?._id;
    const result = await dispatch(
      updateEmployeeThunk({ id: targetId, payload })
    );

    if (updateEmployeeThunk.fulfilled.match(result)) {
      toast.success("Your profile has been updated.");
      setEditOpen(false);
      dispatch(getMyProfileThunk());
    } else {
      toast.error(result.payload || "Failed to update profile.");
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setPasswordLoading(true);
    try {
      await changeMyPassword(currentPassword, newPassword);
      toast.success("Password updated successfully.");
      setPasswordOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(err?.message || "Failed to update password.");
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading && !myProfile) {
    return <Loader label="Loading your profile..." />;
  }

  if (error && !myProfile) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
        <p className="text-sm text-red-600 font-medium">{error}</p>
        <button
          type="button"
          onClick={() => dispatch(getMyProfileThunk())}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Profile
          </h1>
          <p className="mt-1 hidden text-sm text-slate-600 sm:block">
            View your account details, Asana sync status, and schedule.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPasswordError("");
            setPasswordOpen(true);
          }}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <KeyRound className="h-4 w-4" />
          Set / Change Password
        </button>
      </div>

      <EmployeeDetails
        employee={myProfile}
        canEdit={canEditOwnProfile}
        onEdit={() => {
          dispatch(clearEmployeeErrors());
          setEditOpen(true);
        }}
      />

      <Modal
        isOpen={editOpen}
        onClose={() => !actionLoading && setEditOpen(false)}
        title="Edit My Profile"
        size="lg"
      >
        <EmployeeForm
          initialData={myProfile}
          onSubmit={handleUpdate}
          onCancel={() => setEditOpen(false)}
          loading={actionLoading}
          apiError={actionError}
        />
      </Modal>

      <Modal
        isOpen={passwordOpen}
        onClose={() => !passwordLoading && setPasswordOpen(false)}
        title="Set / Change Password"
        size="md"
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {passwordError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {passwordError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Current Password (leave blank if first time setting)
            </label>
            <PasswordInput

              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              New Password (min. 8 characters)
            </label>
            <PasswordInput

              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Confirm New Password
            </label>
            <PasswordInput

              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="workspace-form-actions flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPasswordOpen(false)}
              disabled={passwordLoading}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={passwordLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {passwordLoading ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MyProfilePage;
