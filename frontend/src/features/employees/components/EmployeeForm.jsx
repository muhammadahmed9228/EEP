import { useState, useEffect } from "react";
import { Button, Field, FormActions, Notice } from "../../../shared/components/DesignSystem";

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

  const input = (name, props) => <input type="text" name={name} value={formData[name]} onChange={handleChange} className="ui-field w-full" {...props} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {apiError && <Notice tone="danger">{apiError}</Notice>}
      {!isEditMode && (
        <p className="text-sm text-slate-600">New accounts get the Employee role. After saving, create an invite link or ask them to sign in with their approved Google account.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required error={errors.name}>{input("name", { autoComplete: "off" })}</Field>
        <Field label="Email" required={!isEditMode} error={errors.email} hint={isEditMode ? "Changed through Edit identity on the employee page." : undefined}>
          {input("email", { type: "email", autoComplete: "off", disabled: isEditMode })}
        </Field>
        <Field label="Department">{input("department", { placeholder: "Engineering" })}</Field>
        <Field label="Job title">{input("designation", { placeholder: "Developer" })}</Field>
        <Field label="Employee ID">{input("employeeId", { maxLength: 150 })}</Field>
        <Field label="Joining date">{input("joiningDate", { type: "date" })}</Field>
        <Field label="Work schedule" className="sm:col-span-2">{input("workSchedule", { placeholder: "Monday to Friday, 9:00 AM to 6:00 PM" })}</Field>
      </div>
      <FormActions>
        <Button onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={loading}>
          {isEditMode ? (loading ? "Saving" : "Save changes") : loading ? "Creating" : "Create employee"}
        </Button>
      </FormActions>
    </form>
  );
};

export default EmployeeForm;
