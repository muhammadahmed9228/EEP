import { useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import Modal from "../../../shared/components/Modal";
import ConfirmDialog from "../../../shared/components/ConfirmDialog";
import {
  previewCsvThunk,
  importCsvThunk,
  clearCsvState,
} from "../employeeSlice";

const MAX_FILE_SIZE = 1024 * 1024; // 1 MB
const EXPECTED_HEADERS =
  "name,email,employeeId,department,designation,joiningDate,workSchedule";

const CSVImportModal = ({ isOpen, onClose, onImportSuccess }) => {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const { csvPreview, csvLoading, actionError } = useSelector(
    (state) => state.employees
  );

  const [selectedFile, setSelectedFile] = useState(null);
  const [localError, setLocalError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleClose = () => {
    if (csvLoading) return;
    setSelectedFile(null);
    setLocalError("");
    setConfirmOpen(false);
    dispatch(clearCsvState());
    onClose();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    setLocalError("");
    dispatch(clearCsvState());

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setLocalError("Please upload a valid .csv file.");
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setLocalError("File size exceeds the 1 MB maximum limit.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    await dispatch(previewCsvThunk(file));
  };

  const handleConfirmImport = async () => {
    if (!selectedFile) return;

    const result = await dispatch(importCsvThunk(selectedFile));
    setConfirmOpen(false);

    if (importCsvThunk.fulfilled.match(result)) {
      toast.success("Employees imported successfully.");
      if (onImportSuccess) onImportSuccess();
      handleClose();
    } else {
      toast.error(result.payload || "CSV import failed.");
    }
  };

  const validCount = csvPreview?.validCount ?? csvPreview?.validRows ?? 0;
  const invalidCount = csvPreview?.invalidCount ?? csvPreview?.invalidRows ?? 0;
  const validationErrors = csvPreview?.errors ?? [];
  const previewRows = (csvPreview?.rows ?? csvPreview?.preview ?? []).slice(0, 20);
  const hasValidationErrors = invalidCount > 0 || validationErrors.length > 0;
  const canImport = Boolean(
    selectedFile && csvPreview && !hasValidationErrors && validCount > 0
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title="Import Employees via CSV"
        size="xl"
      >
        <div className="space-y-5">
          {/* Instructions */}
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1.5">
            <p className="font-medium text-slate-800">
              CSV Format Requirements (Max 1 MB, up to 500 rows):
            </p>
            <code className="block bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[11px] text-slate-800 overflow-x-auto">
              {EXPECTED_HEADERS}
            </code>
          </div>

          {/* File Picker */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={csvLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {selectedFile ? "Choose Another CSV" : "Select CSV File"}
            </button>

            {selectedFile && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <FileSpreadsheet className="h-4 w-4 text-slate-500" />
                <span className="font-medium text-slate-900">
                  {selectedFile.name}
                </span>
                <span>({(selectedFile.size / 1024).toFixed(1)} KB)</span>
              </div>
            )}
          </div>

          {(localError || actionError) && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{localError || actionError}</span>
            </div>
          )}

          {csvLoading && (
            <p className="text-sm text-slate-600 font-medium">
              Processing CSV file...
            </p>
          )}

          {/* Preview Summary */}
          {csvPreview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs text-emerald-700">Valid Rows</p>
                    <p className="text-base font-bold text-emerald-900">
                      {validCount}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center gap-2.5">
                  <XCircle className="h-5 w-5 text-red-600 shrink-0" />
                  <div>
                    <p className="text-xs text-red-700">Invalid Rows</p>
                    <p className="text-base font-bold text-red-900">
                      {invalidCount}
                    </p>
                  </div>
                </div>
              </div>

              {/* Validation Errors */}
              {validationErrors.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold text-red-800">
                    Validation Errors (Entire file will be rejected until fixed):
                  </p>
                  <ul className="list-disc list-inside text-xs text-red-700 space-y-1 max-h-36 overflow-y-auto">
                    {validationErrors.map((err, idx) => (
                      <li key={idx}>
                        {typeof err === "string"
                          ? err
                          : `Row ${err.row ?? idx + 1}: ${err.message || err.error}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Preview Table (Up to 20 rows) */}
              {previewRows.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-600">
                    Preview (Showing up to 20 rows):
                  </p>
                  <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-64">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Name</th>
                          <th className="px-3 py-2">Email</th>
                          <th className="px-3 py-2">Employee ID</th>
                          <th className="px-3 py-2">Department</th>
                          <th className="px-3 py-2">Designation</th>
                          <th className="px-3 py-2">Joining Date</th>
                          <th className="px-3 py-2">Work Schedule</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {previewRows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 text-slate-900 whitespace-nowrap">
                              {row.name || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.email || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.employeeId || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.department || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.designation || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.joiningDate || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.workSchedule || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              disabled={csvLoading}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={!canImport || csvLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              Import {validCount > 0 ? `(${validCount})` : ""}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmImport}
        title="Confirm CSV Import"
        message={`Are you sure you want to import ${validCount} employee record(s)?`}
        confirmLabel="Confirm Import"
        variant="primary"
        loading={csvLoading}
      />
    </>
  );
};

export default CSVImportModal;