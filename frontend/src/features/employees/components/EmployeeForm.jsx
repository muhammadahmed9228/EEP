import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";

const INITIAL_FORM = {
  name: "",
  email: "",
  department: "",
  designation: "",
  workSchedule: "",
  employeeId: "",
  joiningDate: "",
};

const EmployeeForm = ({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
  apiError = null,
}) => {
  const isEditMode = Boolean(initialData);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        email: initialData.email || "",
        department: initialData.department || "",
        designation: initialData.designation || "",
        workSchedule: initialData.workSchedule || "",
        employeeId: initialData.employeeId || "",
        joiningDate: initialData.joiningDate?.slice(0, 10) || "",
      });
    } else {
      setFormData(INITIAL_FORM);
    }
    setErrors({});
  }, [initialData]);

  const validate = () => {
    const nextErrors = {};
    if (!formData.name.trim()) {
      nextErrors.name = "Name is required.";
    }
    if (!isEditMode) {
      if (!formData.email.trim()) {
        nextErrors.email = "Email is required.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        nextErrors.email = "Please enter a valid email address.";
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: formData.name.trim(),
      department: formData.department.trim() || null,
      designation: formData.designation.trim() || null,
      workSchedule: formData.workSchedule.trim() || null,
      employeeId: formData.employeeId.trim() || "",
      joiningDate: formData.joiningDate || null,
    };

    if (!isEditMode) {
      payload.email = formData.email.trim().toLowerCase();
    }

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <p className="sm:col-span-2 text-xs text-slate-500">Name and email are required. New accounts receive the Employee role. After saving, generate an invite link for password setup, or ask the employee to sign in with Google.</p>
        <label className="text-xs font-medium text-slate-700">Employee ID (optional)
          <input name="employeeId" value={formData.employeeId} maxLength={150} onChange={handleChange} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-medium text-slate-700">Joining date (optional)
          <input type="date" name="joiningDate" value={formData.joiningDate} onChange={handleChange} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
        </label>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Ali Khan"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-600">{errors.name}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Email Address {!isEditMode && <span className="text-red-500">*</span>}
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            disabled={isEditMode}
            placeholder="ali@example.com"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-600">{errors.email}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Department
          </label>
          <input
            type="text"
            name="department"
            value={formData.department}
            onChange={handleChange}
            placeholder="Engineering"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Designation
          </label>
          <input
            type="text"
            name="designation"
            value={formData.designation}
            onChange={handleChange}
            placeholder="Developer"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Work Schedule
          </label>
          <input
            type="text"
            name="workSchedule"
            value={formData.workSchedule}
            onChange={handleChange}
            placeholder="Monday-Friday, 9:00 AM - 6:00 PM"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      {!isEditMode && (
        <p className="text-xs text-slate-500">
          New accounts are automatically assigned the <span className="font-medium">employee</span> role.
        </p>
      )}

      <div className="workspace-form-actions flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {loading
            ? isEditMode
              ? "Saving..."
              : "Creating..."
            : isEditMode
              ? "Save Changes"
              : "Create Employee"}
        </button>
      </div>
    </form>
  );
};

export default EmployeeForm;
