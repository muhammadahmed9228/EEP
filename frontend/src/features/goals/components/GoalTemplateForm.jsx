import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";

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
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Goal Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="title"
            maxLength={150}
            value={formData.title}
            onChange={handleChange}
            placeholder="Complete Assigned Tasks"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {errors.title && (
            <p className="mt-1 text-xs text-red-600">{errors.title}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Goal Type <span className="text-red-500">*</span>
          </label>
          <select
            name="type"
            value={formData.type}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
          </select>
          {errors.type && (
            <p className="mt-1 text-xs text-red-600">{errors.type}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Category
          </label>
          <input
            type="text"
            name="category"
            maxLength={100}
            value={formData.category}
            onChange={handleChange}
            placeholder="Productivity"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {errors.category && (
            <p className="mt-1 text-xs text-red-600">{errors.category}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Measure of success (KPI) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="kpi"
            maxLength={150}
            value={formData.kpi}
            onChange={handleChange}
            placeholder="Task completion"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {errors.kpi && (
            <p className="mt-1 text-xs text-red-600">{errors.kpi}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Expected result <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="target"
            maxLength={200}
            value={formData.target}
            onChange={handleChange}
            placeholder="90%"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {errors.target && (
            <p className="mt-1 text-xs text-red-600">{errors.target}</p>
          )}
        </div>

        <details className="sm:col-span-2" open={errors.description ? true : undefined}>
          <summary className="cursor-pointer text-sm font-medium text-slate-600">Add instructions (optional)</summary>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Description
          </label>
          <textarea
            name="description"
            rows={3}
            maxLength={2000}
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe measurable expectations for this goal..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-red-600">{errors.description}</p>
          )}
        </details>
      </div>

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
              ? "Save Template"
              : "Create Template"}
        </button>
      </div>
    </form>
  );
};

export default GoalTemplateForm;
