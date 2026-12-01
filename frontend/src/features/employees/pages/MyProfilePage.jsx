import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { ROLES } from "../../../shared/constants/roles";
import Loader from "../../../shared/components/Loader";
import Modal from "../../../shared/components/Modal";
import EmployeeDetails from "../components/EmployeeDetails";
import EmployeeForm from "../components/EmployeeForm";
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          View your account details, Asana sync status, and schedule.
        </p>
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
    </div>
  );
};

export default MyProfilePage;
