import { useState, useEffect } from "react";
import { Button, Field, FormActions, Notice } from "../../../shared/components/DesignSystem";

const INITIAL_TEMPLATE = {
  title: "",
  description: "",
  type: "monthly",
  kpi: "",
  target: "",
  category: "",
};

const GoalTemplateForm = ({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
  apiError = null,
}) => {
  const isEditMode = Boolean(initialData);
  const [formData, setFormData] = useState(INITIAL_TEMPLATE);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.title || "",
        description: initialData.description || "",
        type: initialData.type || "monthly",
        kpi: initialData.kpi || "",
        target: initialData.target || "",
        category: initialData.category || "",
      });
    } else {
      setFormData(INITIAL_TEMPLATE);
    }
    setErrors({});
  }, [initialData]);

  const validate = () => {
    const nextErrors = {};
    const titleTrimmed = formData.title.trim();
    const descTrimmed = formData.description.trim();
    const kpiTrimmed = formData.kpi.trim();
    const targetTrimmed = formData.target.trim();
    const catTrimmed = formData.category.trim();

    if (!titleTrimmed) {
      nextErrors.title = "Title is required.";
    } else if (titleTrimmed.length > 150) {
      nextErrors.title = "Title must be 150 characters or fewer.";
    }

    if (descTrimmed.length > 2000) {
      nextErrors.description = "Description must be 2000 characters or fewer.";
    }

    if (!["monthly", "quarterly"].includes(formData.type)) {
      nextErrors.type = "Type must be monthly or quarterly.";
    }

    if (!kpiTrimmed) {
      nextErrors.kpi = "KPI is required.";
    } else if (kpiTrimmed.length > 150) {
      nextErrors.kpi = "KPI must be 150 characters or fewer.";
    }

    if (!targetTrimmed) {
      nextErrors.target = "Target is required.";
    } else if (targetTrimmed.length > 200) {
      nextErrors.target = "Target must be 200 characters or fewer.";
    }

    if (catTrimmed.length > 100) {
      nextErrors.category = "Category must be 100 characters or fewer.";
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
      title: formData.title.trim(),
      description: formData.description.trim(),
      type: formData.type,
      kpi: formData.kpi.trim(),
      target: formData.target.trim(),
      category: formData.category.trim(),
    };

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {apiError && <Notice tone="danger">{apiError}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Goal title" required error={errors.title} className="sm:col-span-2">
          <input type="text" name="title" maxLength={150} value={formData.title} onChange={handleChange} placeholder="Complete assigned tasks" className="ui-field w-full" />
        </Field>
        <Field label="Plan type" required error={errors.type} hint={formData.type === "quarterly" ? "Used alone, at 100% weight." : "One of 3 goals in a monthly plan."}>
          <select name="type" value={formData.type} onChange={handleChange} className="ui-field w-full">
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
          </select>
        </Field>
        <Field label="Category" error={errors.category}>
          <input type="text" name="category" maxLength={100} value={formData.category} onChange={handleChange} placeholder="Productivity" className="ui-field w-full" />
        </Field>
        <Field label="Measure of success (KPI)" required error={errors.kpi}>
          <input type="text" name="kpi" maxLength={150} value={formData.kpi} onChange={handleChange} placeholder="Task completion" className="ui-field w-full" />
        </Field>
        <Field label="Target" required error={errors.target}>
          <input type="text" name="target" maxLength={200} value={formData.target} onChange={handleChange} placeholder="90%" className="ui-field w-full" />
        </Field>
        <Field label="Instructions (optional)" error={errors.description} className="sm:col-span-2">
          <textarea name="description" rows={3} maxLength={2000} value={formData.description} onChange={handleChange} placeholder="What counts as done, and how it will be checked" className="ui-field w-full" />
        </Field>
      </div>

      <FormActions>
        <Button onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={loading}>
          {isEditMode ? (loading ? "Saving" : "Save template") : loading ? "Creating" : "Create template"}
        </Button>
      </FormActions>
    </form>
  );
};

export default GoalTemplateForm;
