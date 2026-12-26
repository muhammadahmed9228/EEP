import PasswordInput from '../../../shared/components/PasswordInput';
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { KeyRound } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import { Button, ErrorState, FormActions, Notice, PageHeader, TableSkeleton } from "../../../shared/components/DesignSystem";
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

  if (!myProfile) {
    return (
      <div className="space-y-5">
        <PageHeader title="My Profile" />
        <div className="ui-panel">
          {error && !loading
            ? <ErrorState title="Your profile could not load" message={error} onRetry={() => dispatch(getMyProfileThunk())} />
            : <TableSkeleton label="Loading your profile" rows={3} />}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Profile"
        description={canEditOwnProfile ? "Your account and work details." : "Your account and work details. Ask HR to correct anything that is wrong."}
        actions={<Button onClick={() => { setPasswordError(""); setPasswordOpen(true); }}><KeyRound className="h-3.5 w-3.5" />Set or change password</Button>}
      />

      <EmployeeDetails
        employee={myProfile}
        canEdit={canEditOwnProfile}
        onEdit={() => {
          dispatch(clearEmployeeErrors());
          setEditOpen(true);
        }}
      />

      <Modal isOpen={editOpen} onClose={() => !actionLoading && setEditOpen(false)} title="Edit my profile" size="lg">
        <EmployeeForm initialData={myProfile} onSubmit={handleUpdate} onCancel={() => setEditOpen(false)} loading={actionLoading} apiError={actionError} />
      </Modal>

      <Modal isOpen={passwordOpen} onClose={() => !passwordLoading && setPasswordOpen(false)} title="Set or change password" size="md">
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {passwordError && <Notice tone="danger">{passwordError}</Notice>}
          <div>
            <label htmlFor="current-password" className="ui-label">Current password</label>
            <PasswordInput id="current-password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="ui-field" />
            <p className="mt-1 text-xs text-slate-500">Leave blank if you have only signed in with Google.</p>
          </div>
          <div>
            <label htmlFor="profile-new-password" className="ui-label">New password</label>
            <PasswordInput id="profile-new-password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} className="ui-field" />
            <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
          </div>
          <div>
            <label htmlFor="profile-confirm-password" className="ui-label">Confirm new password</label>
            <PasswordInput id="profile-confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} className="ui-field" />
          </div>
          <FormActions>
            <Button onClick={() => setPasswordOpen(false)} disabled={passwordLoading}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={passwordLoading}>{passwordLoading ? "Updating" : "Update password"}</Button>
          </FormActions>
        </form>
      </Modal>
    </div>
  );
};

export default MyProfilePage;
