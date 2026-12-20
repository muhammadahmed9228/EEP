import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { ArrowLeft } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import Loader from "../../../shared/components/Loader";
import Modal from "../../../shared/components/Modal";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import EmployeeDetails from "../components/EmployeeDetails";
import EmployeeIdentity from '../components/EmployeeIdentity';
import EmployeeForm from "../components/EmployeeForm";
import InviteLinkModal from "../components/InviteLinkModal";
import { generateEmployeeInviteLink } from "../services/employeeService";
import {
  getEmployeeByIdThunk,
  updateEmployeeThunk,
  updateEmployeeStatusThunk,
  clearEmployeeErrors,
} from "../employeeSlice";

const EmployeeProfilePage = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    selectedEmployee,
    loading,
    actionLoading,
    actionError,
    error,
  } = useSelector((state) => state.employees);

  const [editOpen, setEditOpen] = useState(false);
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteData, setInviteData] = useState(null);

  useEffect(() => {
    if (id) {
      dispatch(getEmployeeByIdThunk(id));
    }
  }, [id, dispatch]);

  const canEditTarget = (target) => {
    if (!target) return false;
    if (target.role === ROLES.SUPERADMIN) {
      return (
        String(target.id || target._id) ===
        String(user?.id || user?._id)
      );
    }
    if (user?.role === ROLES.SUPERADMIN) return true;
    if (user?.role === ROLES.ADMIN) return target.role === ROLES.EMPLOYEE;
    return false;
  };

  const canToggleTargetStatus = (target) => {
    if (!target || target.role === ROLES.SUPERADMIN) return false;
    if (user?.role === ROLES.SUPERADMIN) return true;
    if (user?.role === ROLES.ADMIN) return target.role === ROLES.EMPLOYEE;
    return false;
  };

  const canInviteTarget = (target) => {
    if (!target) return false;
    if (target.role === ROLES.SUPERADMIN) {
      return user?.role === ROLES.SUPERADMIN;
    }
    if (user?.role === ROLES.SUPERADMIN) return true;
    if (user?.role === ROLES.ADMIN) return target.role === ROLES.EMPLOYEE;
    return false;
  };

  const handleUpdate = async (payload) => {
    const targetId = selectedEmployee?.id || selectedEmployee?._id || id;
    const result = await dispatch(
      updateEmployeeThunk({ id: targetId, payload })
    );

    if (updateEmployeeThunk.fulfilled.match(result)) {
      toast.success("Profile updated successfully.");
      setEditOpen(false);
      dispatch(getEmployeeByIdThunk(id));
    } else {
      toast.error(result.payload || "Failed to update profile.");
    }
  };

  const handleStatusConfirm = async () => {
    const targetId = selectedEmployee?.id || selectedEmployee?._id || id;
    const nextStatus =
      selectedEmployee?.status === "active" ? "inactive" : "active";

    const result = await dispatch(
      updateEmployeeStatusThunk({ id: targetId, status: nextStatus })
    );

    if (updateEmployeeStatusThunk.fulfilled.match(result)) {
      toast.success(
        `Account ${nextStatus === "active" ? "activated" : "deactivated"}.`
      );
      setStatusConfirmOpen(false);
      dispatch(getEmployeeByIdThunk(id));
    } else {
      toast.error(result.payload || "Failed to update status.");
    }
  };

  const handleGenerateInvite = async () => {
    const targetId = selectedEmployee?.id || selectedEmployee?._id || id;
    setInviteLoading(true);
    try {
      const res = await generateEmployeeInviteLink(targetId);
      setInviteData(res.data);
    } catch (err) {
      toast.error(err?.message || "Failed to generate invite link.");
    } finally {
      setInviteLoading(false);
    }
  };

  if (loading && !selectedEmployee) {
    return <Loader label="Loading employee profile..." />;
  }

  if (error && !selectedEmployee) {
    return (
      <div className="space-y-4">
        <Link
          to="/employees"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Directory
        </Link>
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <p className="text-sm text-red-600 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => dispatch(getEmployeeByIdThunk(id))}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const canEdit = canEditTarget(selectedEmployee);
  const canToggleStatus = canToggleTargetStatus(selectedEmployee);
  const isActive = selectedEmployee?.status === "active";

  return (
    <div className="space-y-6"><h1>Employee details</h1>
      <div className="flex items-center justify-between">
        <Link
          to="/employees"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Directory
        </Link>
      </div>

      <EmployeeDetails
        employee={selectedEmployee}
        canEdit={canEdit}
        canToggleStatus={canToggleStatus}
        canInvite={canInviteTarget(selectedEmployee)}
        inviteLoading={inviteLoading}
        onEdit={() => {
          dispatch(clearEmployeeErrors());
          setEditOpen(true);
        }}
        onToggleStatus={() => setStatusConfirmOpen(true)}
        onGenerateInvite={handleGenerateInvite}
      />

      {canEdit && <EmployeeIdentity key={selectedEmployee.id} employeeId={selectedEmployee.id}/>}
      <InviteLinkModal
        isOpen={Boolean(inviteData)}
        onClose={() => setInviteData(null)}
        inviteData={inviteData}
      />

      <Modal
        isOpen={editOpen}
        onClose={() => !actionLoading && setEditOpen(false)}
        title="Edit Employee Profile"
        size="lg"
      >
        <EmployeeForm
          initialData={selectedEmployee}
          onSubmit={handleUpdate}
          onCancel={() => setEditOpen(false)}
          loading={actionLoading}
          apiError={actionError}
        />
      </Modal>

      <ConfirmDialog
        isOpen={statusConfirmOpen}
        onClose={() => !actionLoading && setStatusConfirmOpen(false)}
        onConfirm={handleStatusConfirm}
        title={`${isActive ? "Deactivate" : "Activate"} Employee`}
        message={`Are you sure you want to ${
          isActive ? "deactivate" : "activate"
        } ${selectedEmployee?.name || "this employee"}?`}
        confirmLabel={isActive ? "Deactivate" : "Activate"}
        variant={isActive ? "danger" : "primary"}
        loading={actionLoading}
      />
    </div>
  );
};

export default EmployeeProfilePage;
